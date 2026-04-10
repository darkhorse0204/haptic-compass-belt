// sensor_mpu6050.h — MPU6050 I2C IMU Driver

#ifndef SENSOR_MPU6050_H
#define SENSOR_MPU6050_H

#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>

struct IMUData {
  float accelX, accelY, accelZ;   // g
  float gyroX, gyroY, gyroZ;      // °/s
  float pitch, roll, yaw;          // degrees
  bool valid;
};

class SensorMPU6050 {
public:
  SensorMPU6050();
  
  bool begin(int sdaPin, int sclPin);
  IMUData read();
  bool isConnected() const;
  void calibrate(int samples = 100);

private:
  Adafruit_MPU6050 mpu;
  bool connected;
  float gyroBiasX, gyroBiasY, gyroBiasZ;
  float pitch, roll, yaw;
  unsigned long lastReadTime;
  
  void computeAngles(float ax, float ay, float az, float gx, float gy, float gz, float dt);
};

#endif
