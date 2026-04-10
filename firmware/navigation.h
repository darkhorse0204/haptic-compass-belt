// navigation.h — Haptic Navigation Logic

#ifndef NAVIGATION_H
#define NAVIGATION_H

#include <Arduino.h>

struct MotorCommand {
  uint8_t leftPWM;
  uint8_t rightPWM;
  const char* direction;  // "straight", "left", "right"
};

struct NavState {
  float bearing;        // degrees to destination
  float heading;        // current simulated heading
  float error;          // directional error
  float distance;       // meters to destination
  bool atDestination;
  MotorCommand motors;
};

class NavigationEngine {
public:
  NavigationEngine();
  
  // Set destination coordinates
  void setDestination(float lat, float lng);
  
  // Update with current position and gyro Z
  NavState update(float currentLat, float currentLng, float gyroZ, float dt);
  
  // Set simulated heading directly (for testing)
  void setHeading(float heading);
  
  // Get current state
  NavState getState() const;

private:
  float destLat, destLng;
  float heading;
  float smoothedHeading;
  NavState lastState;
  
  static float haversineDistance(float lat1, float lng1, float lat2, float lng2);
  static float computeBearing(float lat1, float lng1, float lat2, float lng2);
  MotorCommand mapToMotors(float bearing, float heading);
};

#endif
