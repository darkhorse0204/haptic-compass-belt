// config.h — Haptic Compass Belt Configuration
// Updated to match ACTUAL hardware wiring

#ifndef CONFIG_H
#define CONFIG_H

// ═══════════════════════════════════════
//  WiFi Configuration
//  *** UPDATE THESE WITH YOUR WIFI ***
// ═══════════════════════════════════════
#define WIFI_SSID       "AndroidAP_1972"
#define WIFI_PASSWORD   "123456789"
#define WIFI_TIMEOUT_MS 15000

// ═══════════════════════════════════════
//  Firebase Configuration
// ═══════════════════════════════════════
#define FIREBASE_HOST   "haptic-ada-default-rtdb.firebaseio.com"
#define FIREBASE_API_KEY "AIzaSyCgg0-9FjAAOChVWTQ9ASApGNYNEnXOSRw"
#define FIREBASE_PROJECT "haptic-ada"

// ═══════════════════════════════════════
//  GPIO Pin Mapping — ACTUAL WIRING
// ═══════════════════════════════════════

// I2C Bus (MPU6050)
#define PIN_SDA         21
#define PIN_SCL         22

// DHT22 (with 10k pull-up to 3.3V)
#define PIN_DHT         4
#define DHT_TYPE        DHT22

// NO MOTORS in current build
// Motors disabled — using LED-only mode
#define MOTORS_ENABLED  false

// LEDs — YOUR ACTUAL WIRING
#define PIN_LED_1       16    // White LED → GND
#define PIN_LED_2       17    // Green LED → GND
#define PIN_LED_3       18    // Red LED → GND
#define PIN_LED_4       19    // Green LED → GND

// ═══════════════════════════════════════
//  Task Timing (milliseconds)
// ═══════════════════════════════════════
#define INTERVAL_MPU_READ     100   // 10Hz IMU
#define INTERVAL_DHT_READ     2000  // 0.5Hz DHT22
#define INTERVAL_FIREBASE_TX  2500  // 0.4Hz telemetry push (frees up CPU for IMU loop)
#define INTERVAL_FIREBASE_RX  1000  // 1Hz command poll
#define INTERVAL_ACTUATOR     100   // 10Hz actuator update
#define INTERVAL_LED_BLINK    500   // 2Hz LED blink
#define INTERVAL_SERIAL_LOG   2000  // 0.5Hz serial debug

// ═══════════════════════════════════════
//  Safe Location (SJT, VIT Vellore)
// ═══════════════════════════════════════
#define HOME_LAT        12.9692
#define HOME_LNG        79.1559

// ═══════════════════════════════════════
//  Device Identity
// ═══════════════════════════════════════
#define DEVICE_ID       "haptic_belt_001"
#define FW_VERSION      "1.1.0"

// ═══════════════════════════════════════
//  Sensor Calibration
// ═══════════════════════════════════════
#define MPU_GYRO_RANGE  MPU6050_RANGE_250_DEG
#define MPU_ACCEL_RANGE MPU6050_RANGE_2_G

// Navigation
#define NAV_DEADZONE_DEG    15
#define NAV_ARRIVAL_METERS  10
#define NAV_MAX_MOTOR_ERROR 90

#endif // CONFIG_H
