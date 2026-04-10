// navigation-engine.js — Bearing Computation + Haptic Motor Mapping

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// Default safe location: SJT, VIT Vellore
export const SAFE_LOCATION = {
  lat: 12.9692,
  lng: 79.1559,
  label: 'SJT, VIT Vellore'
};

// Haversine distance (meters)
export function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius in meters
  const φ1 = lat1 * DEG2RAD;
  const φ2 = lat2 * DEG2RAD;
  const Δφ = (lat2 - lat1) * DEG2RAD;
  const Δλ = (lng2 - lng1) * DEG2RAD;

  const a = Math.sin(Δφ / 2) ** 2 +
            Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Compute bearing from point 1 to point 2 (degrees, 0=North, clockwise)
export function computeBearing(lat1, lng1, lat2, lng2) {
  const φ1 = lat1 * DEG2RAD;
  const φ2 = lat2 * DEG2RAD;
  const Δλ = (lng2 - lng1) * DEG2RAD;

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) -
            Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * RAD2DEG + 360) % 360;
}

// Simulate heading from gyro Z integration (no magnetometer)
let _simulatedHeading = 0;
let _headingSmoothed = 0;
const EMA_ALPHA = 0.3;

export function updateSimulatedHeading(gyroZ, dt) {
  // Integrate gyro Z-axis for yaw change
  _simulatedHeading = (_simulatedHeading + gyroZ * dt + 360) % 360;
  // Exponential moving average smoothing
  _headingSmoothed = _headingSmoothed * (1 - EMA_ALPHA) + _simulatedHeading * EMA_ALPHA;
  return _headingSmoothed;
}

export function getSimulatedHeading() {
  return _headingSmoothed;
}

export function setSimulatedHeading(heading) {
  _simulatedHeading = heading;
  _headingSmoothed = heading;
}

// Compute directional error between bearing and heading
// Returns value in [-180, 180] where positive = turn right
export function computeDirectionalError(bearing, heading) {
  let error = ((bearing - heading) + 540) % 360 - 180;
  return error;
}

// Map directional error to motor PWM values
// Returns { left: 0-255, right: 0-255 }
export function mapBearingToMotors(bearing, heading) {
  const error = computeDirectionalError(bearing, heading);
  const DEADZONE = 15; // degrees — no correction needed
  const MAX_ERROR = 90; // beyond this = max vibration

  if (Math.abs(error) < DEADZONE) {
    // On track — pulse both gently
    return { left: 80, right: 80, direction: 'straight' };
  }

  // Intensity scales with error magnitude
  const intensity = Math.min(255, Math.floor((Math.abs(error) / MAX_ERROR) * 255));

  if (error > 0) {
    // Need to turn RIGHT → vibrate right motor
    return { left: 0, right: intensity, direction: 'right' };
  } else {
    // Need to turn LEFT → vibrate left motor
    return { left: intensity, right: 0, direction: 'left' };
  }
}

// Edge case handling
export function isAtDestination(lat, lng, destLat, destLng, thresholdMeters = 10) {
  return haversineDistance(lat, lng, destLat, destLng) < thresholdMeters;
}

// Get compass direction label from bearing
export function bearingToCompass(bearing) {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                       'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(bearing / 22.5) % 16;
  return directions[index];
}

// Get status summary for UI
export function getNavigationStatus(currentLat, currentLng, destLat, destLng, heading) {
  const distance = haversineDistance(currentLat, currentLng, destLat, destLng);
  const bearing = computeBearing(currentLat, currentLng, destLat, destLng);
  const error = computeDirectionalError(bearing, heading);
  const motors = mapBearingToMotors(bearing, heading);
  const atDest = isAtDestination(currentLat, currentLng, destLat, destLng);
  
  return {
    distance: Math.round(distance),
    bearing: Math.round(bearing * 10) / 10,
    heading: Math.round(heading * 10) / 10,
    error: Math.round(error * 10) / 10,
    compassDirection: bearingToCompass(bearing),
    motors,
    atDestination: atDest
  };
}
