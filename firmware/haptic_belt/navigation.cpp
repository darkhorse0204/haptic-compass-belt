// navigation.cpp — Haptic Navigation Logic Implementation

#include "navigation.h"
#include "config.h"
#include <math.h>

#define DEG2RAD 0.01745329251
#define RAD2DEG 57.2957795131
#define EARTH_RADIUS 6371000.0  // meters

NavigationEngine::NavigationEngine() 
  : destLat(HOME_LAT), destLng(HOME_LNG), heading(0), smoothedHeading(0) {
  lastState = { 0, 0, 0, 0, false, { 0, 0, "stopped" } };
}

void NavigationEngine::setDestination(float lat, float lng) {
  destLat = lat;
  destLng = lng;
  Serial.printf("[Nav] Destination set: %.6f, %.6f\n", lat, lng);
}

NavState NavigationEngine::update(float currentLat, float currentLng, float gyroZ, float dt) {
  NavState state;
  
  // 1. Compute distance
  state.distance = haversineDistance(currentLat, currentLng, destLat, destLng);
  
  // 2. Check if arrived
  state.atDestination = (state.distance < NAV_ARRIVAL_METERS);
  
  if (state.atDestination) {
    state.bearing = 0;
    state.heading = heading;
    state.error = 0;
    state.motors = { 80, 80, "arrived" };  // Gentle pulse both = arrived signal
    lastState = state;
    return state;
  }
  
  // 3. Compute bearing to destination
  state.bearing = computeBearing(currentLat, currentLng, destLat, destLng);
  
  // 4. Update heading from gyro Z integration (no magnetometer available)
  heading += gyroZ * dt;
  while (heading > 360.0) heading -= 360.0;
  while (heading < 0.0) heading += 360.0;
  
  // EMA smoothing
  smoothedHeading = smoothedHeading * 0.7 + heading * 0.3;
  state.heading = smoothedHeading;
  
  // 5. Compute directional error
  state.error = fmod(state.bearing - state.heading + 540.0, 360.0) - 180.0;
  
  // 6. Map to motor commands
  state.motors = mapToMotors(state.bearing, state.heading);
  
  lastState = state;
  return state;
}

void NavigationEngine::setHeading(float h) {
  heading = h;
  smoothedHeading = h;
}

NavState NavigationEngine::getState() const {
  return lastState;
}

// ─── Motor Mapping ───
MotorCommand NavigationEngine::mapToMotors(float bearing, float hdg) {
  float error = fmod(bearing - hdg + 540.0, 360.0) - 180.0;
  MotorCommand cmd;
  
  if (abs(error) < NAV_DEADZONE_DEG) {
    // On track — gentle pulse both
    cmd.leftPWM = 80;
    cmd.rightPWM = 80;
    cmd.direction = "straight";
  } else if (error > 0) {
    // Turn right
    float intensity = min(255.0f, (abs(error) / (float)NAV_MAX_MOTOR_ERROR) * 255.0f);
    cmd.leftPWM = 0;
    cmd.rightPWM = (uint8_t)intensity;
    cmd.direction = "right";
  } else {
    // Turn left
    float intensity = min(255.0f, (abs(error) / (float)NAV_MAX_MOTOR_ERROR) * 255.0f);
    cmd.leftPWM = (uint8_t)intensity;
    cmd.rightPWM = 0;
    cmd.direction = "left";
  }
  
  return cmd;
}

// ─── Haversine Distance ───
float NavigationEngine::haversineDistance(float lat1, float lng1, float lat2, float lng2) {
  float dLat = (lat2 - lat1) * DEG2RAD;
  float dLng = (lng2 - lng1) * DEG2RAD;
  float a = sin(dLat / 2) * sin(dLat / 2) +
            cos(lat1 * DEG2RAD) * cos(lat2 * DEG2RAD) *
            sin(dLng / 2) * sin(dLng / 2);
  float c = 2 * atan2(sqrt(a), sqrt(1 - a));
  return EARTH_RADIUS * c;
}

// ─── Bearing Computation ───
float NavigationEngine::computeBearing(float lat1, float lng1, float lat2, float lng2) {
  float phi1 = lat1 * DEG2RAD;
  float phi2 = lat2 * DEG2RAD;
  float dLambda = (lng2 - lng1) * DEG2RAD;
  
  float y = sin(dLambda) * cos(phi2);
  float x = cos(phi1) * sin(phi2) - sin(phi1) * cos(phi2) * cos(dLambda);
  float bearing = atan2(y, x) * RAD2DEG;
  
  return fmod(bearing + 360.0, 360.0);
}
