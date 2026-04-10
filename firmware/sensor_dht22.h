// sensor_dht22.h — DHT22 Temperature/Humidity Sensor Driver

#ifndef SENSOR_DHT22_H
#define SENSOR_DHT22_H

#include <Arduino.h>
#include <DHT.h>

struct DHTData {
  float temperature;  // °C
  float humidity;     // %
  bool valid;
};

class SensorDHT22 {
public:
  SensorDHT22();
  bool begin(int pin);
  DHTData read();
  bool isConnected() const;

private:
  DHT* dht;
  bool connected;
  int dataPin;
  float lastTemp, lastHumidity;
};

#endif
