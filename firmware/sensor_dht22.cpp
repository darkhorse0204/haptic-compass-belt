// sensor_dht22.cpp — DHT22 Temperature/Humidity Sensor Driver
// Enhanced with retry logic and better diagnostics

#include "sensor_dht22.h"
#include "config.h"

SensorDHT22::SensorDHT22() : dht(nullptr), connected(false), dataPin(0), lastTemp(0), lastHumidity(0) {}

bool SensorDHT22::begin(int pin) {
  dataPin = pin;
  dht = new DHT(pin, DHT22);
  dht->begin();
  
  Serial.printf("[DHT22] Initializing on GPIO%d...\n", pin);
  Serial.println("[DHT22] Waiting 2.5s for sensor warm-up...");
  delay(2500);  // DHT22 needs at least 2s to stabilize
  
  // Try reading up to 3 times
  for (int attempt = 1; attempt <= 3; attempt++) {
    float t = dht->readTemperature();
    float h = dht->readHumidity();
    
    if (!isnan(t) && !isnan(h)) {
      connected = true;
      lastTemp = t;
      lastHumidity = h;
      Serial.printf("[DHT22] ✓ Ready! T=%.1f°C H=%.1f%% (attempt %d)\n", t, h, attempt);
      return true;
    }
    
    Serial.printf("[DHT22] Read attempt %d/3 failed, retrying in 2s...\n", attempt);
    delay(2000);
  }
  
  // Mark connected anyway — it might work later
  connected = true;
  Serial.println("[DHT22] ⚠ Initial reads failed — will keep retrying in loop");
  Serial.println("[DHT22] Check: DATA→GPIO4, VCC→3.3V, GND→GND, 10k pull-up between DATA and VCC");
  return false;
}

DHTData SensorDHT22::read() {
  DHTData data;
  data.valid = false;
  
  if (!dht) return data;
  
  float t = dht->readTemperature();
  float h = dht->readHumidity();
  
  if (isnan(t) || isnan(h)) {
    // Use last valid reading if available
    if (lastTemp != 0) {
      data.temperature = lastTemp;
      data.humidity = lastHumidity;
      data.valid = true;
    }
    return data;
  }
  
  // Sanity check
  if (t < -40 || t > 80 || h < 0 || h > 100) {
    data.temperature = lastTemp;
    data.humidity = lastHumidity;
    data.valid = false;
    return data;
  }
  
  // First successful read after boot
  if (!connected || lastTemp == 0) {
    Serial.printf("[DHT22] ✓ First valid read: T=%.1f°C H=%.1f%%\n", t, h);
    connected = true;
  }
  
  lastTemp = t;
  lastHumidity = h;
  data.temperature = t;
  data.humidity = h;
  data.valid = true;
  
  return data;
}

bool SensorDHT22::isConnected() const {
  return connected;
}
