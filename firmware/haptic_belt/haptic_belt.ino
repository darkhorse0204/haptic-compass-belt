/*
 * ═══════════════════════════════════════════════════════════
 *  Haptic Compass Belt — ESP32 Firmware v1.1
 *  Digital Twin Wearable for Dementia Patient Navigation
 * ═══════════════════════════════════════════════════════════
 * 
 *  ACTUAL Hardware Connected:
 *    - ESP32 NodeMCU-32S (38-pin)
 *    - MPU6050 (I2C: GPIO21 SDA, GPIO22 SCL)
 *    - DHT22 (GPIO4, 10kΩ pull-up to 3.3V)
 *    - 4x LEDs:
 *        GPIO16 → Red LED → GND
 *        GPIO17 → Green LED → GND
 *        GPIO18 → White LED   → GND
 *        GPIO19 → Green LED → GND
 *    - NO motors in this build
 * 
 *  Cloud: Firebase RTDB (haptic-ada)
 *  Protocol: HTTP REST (WiFi)
 *  Telemetry: 1Hz push to /belt_telemetry
 *  Commands: 1Hz poll from /belt_commands
 */

#include <WiFi.h>
#include <ArduinoJson.h>

#include "config.h"
#include "task_scheduler.h"
#include "sensor_mpu6050.h"
#include "sensor_dht22.h"
#include "actuator_leds.h"
#include "firebase_client.h"

// Only include motor/nav if motors are enabled
#if MOTORS_ENABLED
  #include "actuator_motors.h"
  #include "navigation.h"
#endif

// ─── Global Objects ───
TaskScheduler scheduler;
SensorMPU6050 imu;
SensorDHT22 dht;
LEDController leds;
FirebaseClient firebase;

#if MOTORS_ENABLED
  MotorController motors;
  NavigationEngine nav;
#endif

// ─── State ───
IMUData imuData;
DHTData dhtData;
String currentMode = "idle";
float destLat = HOME_LAT;
float destLng = HOME_LNG;
unsigned long bootTime;

// ═══════════════════════════════════════
//  Task Callbacks
// ═══════════════════════════════════════

void taskReadIMU() {
  imuData = imu.read();
}

void taskReadDHT() {
  dhtData = dht.read();
}

void taskPushTelemetry() {
  if (!firebase.isConnected()) return;
  
  // Build JSON payload
  JsonDocument doc;
  doc["timestamp"] = millis();
  
  // IMU data (REAL from MPU6050)
  JsonObject imuObj = doc["imu"].to<JsonObject>();
  JsonObject accel = imuObj["accel"].to<JsonObject>();
  accel["x"] = round(imuData.accelX * 100) / 100.0;
  accel["y"] = round(imuData.accelY * 100) / 100.0;
  accel["z"] = round(imuData.accelZ * 100) / 100.0;
  JsonObject gyro = imuObj["gyro"].to<JsonObject>();
  gyro["x"] = round(imuData.gyroX * 100) / 100.0;
  gyro["y"] = round(imuData.gyroY * 100) / 100.0;
  gyro["z"] = round(imuData.gyroZ * 100) / 100.0;
  imuObj["pitch"] = round(imuData.pitch * 10) / 10.0;
  imuObj["roll"] = round(imuData.roll * 10) / 10.0;
  imuObj["yaw"] = round(imuData.yaw * 10) / 10.0;
  
  // Environment (REAL from DHT22)
  JsonObject env = doc["environment"].to<JsonObject>();
  env["temperature"] = round(dhtData.temperature * 10) / 10.0;
  env["humidity"] = round(dhtData.humidity * 10) / 10.0;
  
  // Health (NO real sensors — set 0, web dashboard provides simulated values)
  JsonObject health = doc["health"].to<JsonObject>();
  health["bpm"] = 0;
  health["spo2"] = 0;
  health["body_temp"] = 0;
  health["gsr"] = 0;
  
  // Location (NO GPS — set 0)
  JsonObject loc = doc["location"].to<JsonObject>();
  loc["lat"] = 0;
  loc["lng"] = 0;
  loc["accuracy"] = 0;
  
  // Battery (NO sensor — estimated from voltage)
  JsonObject batt = doc["battery"].to<JsonObject>();
  batt["level"] = 100;  // USB powered
  batt["charging"] = true;
  batt["voltage"] = 5.0;
  
  // Actuator state
  JsonObject act = doc["actuators"].to<JsonObject>();
  
  // Motors (not connected in this build)
  JsonObject mLeft = act["motor_left"].to<JsonObject>();
  JsonObject mRight = act["motor_right"].to<JsonObject>();
  #if MOTORS_ENABLED
    mLeft["active"] = motors.isLeftActive();
    mLeft["pwm"] = motors.getLeftPWM();
    mRight["active"] = motors.isRightActive();
    mRight["pwm"] = motors.getRightPWM();
  #else
    mLeft["active"] = false;
    mLeft["pwm"] = 0;
    mRight["active"] = false;
    mRight["pwm"] = 0;
  #endif
  
  JsonArray ledArr = act["leds"].to<JsonArray>();
  for (int i = 0; i < 4; i++) ledArr.add(leds.getLEDState(i));
  
  // Source tracking
  JsonObject src = doc["source"].to<JsonObject>();
  src["imu"] = imu.isConnected() ? "real" : "disconnected";
  src["temperature"] = dht.isConnected() ? "real" : "disconnected";
  src["humidity"] = dht.isConnected() ? "real" : "disconnected";
  src["bpm"] = "simulated";
  src["spo2"] = "simulated";
  src["body_temp"] = "simulated";
  src["gsr"] = "simulated";
  src["gps_lat"] = "simulated";
  src["gps_lng"] = "simulated";
  src["battery"] = "usb_powered";
  
  doc["device_id"] = DEVICE_ID;
  doc["firmware_version"] = FW_VERSION;
  doc["uptime_ms"] = millis() - bootTime;
  
  String payload;
  serializeJson(doc, payload);
  
  firebase.writeTelemetry(payload);
}

void taskCheckCommands() {
  if (!firebase.isConnected()) return;
  
  String cmdJson = firebase.readCommands();
  if (cmdJson.length() == 0 || cmdJson == "null") return;
  
  FirebaseClient::Command cmd = firebase.parseCommand(cmdJson);
  if (!cmd.valid) return;
  
  // Only process if mode changed
  if (cmd.mode != currentMode) {
    Serial.printf("[CMD] Mode change: %s → %s\n", currentMode.c_str(), cmd.mode.c_str());
    currentMode = cmd.mode;
    
    if (currentMode == "idle") {
      #if MOTORS_ENABLED
        motors.stop();
      #endif
    } else if (currentMode == "guide_home") {
      #if MOTORS_ENABLED
        nav.setDestination(cmd.destLat, cmd.destLng);
      #endif
    } else if (currentMode == "panic") {
      #if MOTORS_ENABLED
        motors.setBoth(255, 255);
      #endif
      leds.patternPanic();
    }
  }
  
  // Update destination if changed
  if (abs(cmd.destLat - destLat) > 0.0001 || abs(cmd.destLng - destLng) > 0.0001) {
    destLat = cmd.destLat;
    destLng = cmd.destLng;
    #if MOTORS_ENABLED
      nav.setDestination(destLat, destLng);
    #endif
  }
}

void taskUpdateActuators() {
  // LED animation update
  leds.update();
  
  // Motor/navigation control (only if motors are connected)
  #if MOTORS_ENABLED
    if (currentMode == "guide_home" && imuData.valid) {
      NavState navState = nav.update(destLat, destLng, imuData.gyroZ, 0.1);
      if (!navState.atDestination) {
        motors.setBoth(navState.motors.leftPWM, navState.motors.rightPWM);
      } else {
        motors.setBoth(80, 80);
        leds.patternArrived();
      }
    }
  #else
    // Pure LED pattern logic for VIDEO RECORDING DEMO
    if (currentMode == "guide_home") {
      leds.patternDemoNavigation();
    } else if (currentMode == "panic") {
      leds.patternPanic();
    } else {
      leds.patternIdle();
    }
  #endif
}

void taskSerialLog() {
  Serial.println("─────────────────────────────");
  Serial.printf("Mode: %s | Uptime: %lus\n", currentMode.c_str(), (millis() - bootTime) / 1000);
  
  if (imuData.valid) {
    Serial.printf("IMU: P=%.1f° R=%.1f° Y=%.1f° | Ax=%.2f Ay=%.2f Az=%.2f\n",
      imuData.pitch, imuData.roll, imuData.yaw,
      imuData.accelX, imuData.accelY, imuData.accelZ);
  } else {
    Serial.println("IMU: DISCONNECTED");
  }
  
  if (dhtData.valid) {
    Serial.printf("DHT: T=%.1f°C H=%.1f%%\n", dhtData.temperature, dhtData.humidity);
  } else {
    Serial.println("DHT: DISCONNECTED");
  }
  
  Serial.printf("LEDs: %d%d%d%d (GPIO16,17,18,19)\n",
    leds.getLEDState(0), leds.getLEDState(1), 
    leds.getLEDState(2), leds.getLEDState(3));
  
  Serial.printf("WiFi: %s | Heap: %d bytes\n",
    WiFi.status() == WL_CONNECTED ? "Connected" : "Disconnected",
    ESP.getFreeHeap());
}

// ═══════════════════════════════════════
//  Setup
// ═══════════════════════════════════════

void connectWiFi() {
  Serial.printf("[WiFi] Connecting to %s", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_TIMEOUT_MS) {
    delay(500);
    Serial.print(".");
    // Blink LED while connecting
    leds.setLED(0, !leds.getLEDState(0));
  }
  leds.setLED(0, false);
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WiFi] Connected! IP: %s\n", WiFi.localIP().toString().c_str());
    // Flash all LEDs 3 times on success
    for (int i = 0; i < 3; i++) {
      leds.setAll(true); delay(150);
      leds.setAll(false); delay(150);
    }
  } else {
    Serial.println("\n[WiFi] FAILED — running offline");
    // Rapid blink red LED to indicate failure
    for (int i = 0; i < 10; i++) {
      leds.setLED(2, true); delay(100); // Red LED = GPIO18
      leds.setLED(2, false); delay(100);
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(1000);
  
  bootTime = millis();
  
  Serial.println();
  Serial.println("╔═══════════════════════════════════════╗");
  Serial.println("║  Haptic Compass Belt — Firmware v1.1  ║");
  Serial.println("║  Hardware: MPU6050 + DHT22 + 4 LEDs   ║");
  Serial.println("╚═══════════════════════════════════════╝");
  
  // 1. Initialize LEDs first (for visual boot feedback)
  Serial.println("\n[Boot] Initializing LEDs...");
  leds.begin(PIN_LED_1, PIN_LED_2, PIN_LED_3, PIN_LED_4);
  
  // Boot sequence — chase animation
  for (int i = 0; i < 4; i++) {
    leds.setLED(i, true);
    delay(200);
  }
  delay(300);
  leds.setAll(false);
  
  // 2. Initialize sensors
  Serial.println("[Boot] Initializing MPU6050...");
  imu.begin(PIN_SDA, PIN_SCL);
  
  Serial.println("[Boot] Initializing DHT22...");
  dht.begin(PIN_DHT);
  
  // 3. Motors (only if enabled)
  #if MOTORS_ENABLED
    Serial.println("[Boot] Initializing motors...");
    motors.begin(PIN_MOTOR_LEFT, PIN_MOTOR_RIGHT, PWM_FREQ, PWM_RESOLUTION);
    nav.setDestination(HOME_LAT, HOME_LNG);
  #else
    Serial.println("[Boot] Motors: DISABLED (LED-only build)");
  #endif
  
  // 4. Connect WiFi
  Serial.println("[Boot] Connecting WiFi...");
  connectWiFi();
  
  // 5. Initialize Firebase
  Serial.println("[Boot] Initializing Firebase...");
  firebase.begin(FIREBASE_HOST, FIREBASE_API_KEY);
  
  // 6. Register tasks
  Serial.println("[Boot] Registering tasks...");
  scheduler.addTask("imu_read",       taskReadIMU,         INTERVAL_MPU_READ);
  scheduler.addTask("dht_read",       taskReadDHT,         INTERVAL_DHT_READ);
  scheduler.addTask("firebase_tx",    taskPushTelemetry,   INTERVAL_FIREBASE_TX);
  scheduler.addTask("firebase_rx",    taskCheckCommands,    INTERVAL_FIREBASE_RX);
  scheduler.addTask("actuator",       taskUpdateActuators,  INTERVAL_ACTUATOR);
  scheduler.addTask("serial_log",     taskSerialLog,        INTERVAL_SERIAL_LOG);
  
  Serial.printf("\n[Boot] Complete! %d tasks registered.\n", scheduler.getTaskCount());
  Serial.println("═══════════════════════════════════════\n");
  
  // Signal ready — green LEDs solid
  leds.setLED(1, true);  // Green LED GPIO17
  leds.setLED(3, true);  // Green LED GPIO19
}

// ═══════════════════════════════════════
//  Main Loop
// ═══════════════════════════════════════

void loop() {
  scheduler.run();
  
  // WiFi auto-reconnect every 30s
  static unsigned long lastWiFiCheck = 0;
  if (millis() - lastWiFiCheck > 30000) {
    lastWiFiCheck = millis();
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("[WiFi] Reconnecting...");
      WiFi.reconnect();
    }
  }
}
