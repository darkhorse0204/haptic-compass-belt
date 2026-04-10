// sensor_mpu6050.cpp — MPU6050 I2C IMU Driver Implementation

#include "sensor_mpu6050.h"
#include "config.h"

SensorMPU6050::SensorMPU6050() 
  : connected(false), gyroBiasX(0), gyroBiasY(0), gyroBiasZ(0),
    pitch(0), roll(0), yaw(0), lastReadTime(0) {}

bool SensorMPU6050::begin(int sdaPin, int sclPin) {
  Wire.begin(sdaPin, sclPin);
  
  if (!mpu.begin()) {
    Serial.println("[MPU6050] ERROR: Sensor not found!");
    connected = false;
    return false;
  }
  
  // Configure ranges
  mpu.setAccelerometerRange(MPU6050_RANGE_2_G);
  mpu.setGyroRange(MPU6050_RANGE_250_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);
  
  connected = true;
  lastReadTime = millis();
  
  Serial.println("[MPU6050] Initialized successfully");
  Serial.println("[MPU6050] Calibrating gyro...");
  calibrate(200);
  
  return true;
}

void SensorMPU6050::calibrate(int samples) {
  float sumGX = 0, sumGY = 0, sumGZ = 0;
  
  for (int i = 0; i < samples; i++) {
    sensors_event_t a, g, temp;
    mpu.getEvent(&a, &g, &temp);
    
    sumGX += g.gyro.x;
    sumGY += g.gyro.y;
    sumGZ += g.gyro.z;
    
    delay(5);
  }
  
  gyroBiasX = sumGX / samples;
  gyroBiasY = sumGY / samples;
  gyroBiasZ = sumGZ / samples;
  
  Serial.printf("[MPU6050] Gyro bias: X=%.4f Y=%.4f Z=%.4f\n", gyroBiasX, gyroBiasY, gyroBiasZ);
}

IMUData SensorMPU6050::read() {
  IMUData data;
  data.valid = false;
  
  if (!connected) return data;
  
  sensors_event_t a, g, temp;
  mpu.getEvent(&a, &g, &temp);
  
  // Acceleration in g (raw is m/s², divide by 9.81)
  data.accelX = a.acceleration.x / 9.81;
  data.accelY = a.acceleration.y / 9.81;
  data.accelZ = a.acceleration.z / 9.81;
  
  // Gyro in °/s (raw is rad/s, convert to deg/s) with bias correction
  data.gyroX = (g.gyro.x - gyroBiasX) * 57.2958;
  data.gyroY = (g.gyro.y - gyroBiasY) * 57.2958;
  data.gyroZ = (g.gyro.z - gyroBiasZ) * 57.2958;
  
  // Compute elapsed time
  unsigned long now = millis();
  float dt = (now - lastReadTime) / 1000.0;
  lastReadTime = now;
  
  // Relaxed restrictive dt limit: HTTP PATCH to Firebase blocks for ~1sec,
  // causing dt to exceed 1.0 and skip angle computation entirely!
  if (dt > 0.0) {
    computeAngles(data.accelX, data.accelY, data.accelZ,
                  data.gyroX, data.gyroY, data.gyroZ, dt);
  }
  
  data.pitch = pitch;
  data.roll = roll;
  data.yaw = yaw;
  data.valid = true;
  
  return data;
}

void SensorMPU6050::computeAngles(float ax, float ay, float az, float gx, float gy, float gz, float dt) {
  // Accelerometer-derived angles
  float accelPitch = atan2(ay, sqrt(ax * ax + az * az)) * 57.2958;
  float accelRoll  = atan2(-ax, az) * 57.2958;
  
  // Complementary filter (gyro + accel fusion)
  // α = 0.96 for gyro trust, 0.04 for accel correction
  float alpha = 0.96;
  
  pitch = alpha * (pitch + gx * dt) + (1.0 - alpha) * accelPitch;
  roll  = alpha * (roll + gy * dt)  + (1.0 - alpha) * accelRoll;
  
  // Yaw from gyro integration only (no magnetometer)
  yaw += gz * dt;
  if (yaw > 360.0) yaw -= 360.0;
  if (yaw < 0.0) yaw += 360.0;
}

bool SensorMPU6050::isConnected() const {
  return connected;
}
