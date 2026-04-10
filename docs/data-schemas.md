# Haptic Compass Belt — Data Schemas

## Firebase Realtime Database Structure

```
haptic-ada-default-rtdb
├── belt_telemetry/          ← Overwritten at 1Hz
├── belt_commands/           ← Overwritten on command change  
└── belt_history/            ← Append-only (push)
    ├── -NxABC123/
    ├── -NxABC124/
    └── ...
```

---

## `/belt_telemetry` — Real-time Sensor Data

Written by: **Simulation Engine (Web)** or **ESP32 Firmware**  
Read by: **All clients** (Web Dashboard, Android App, ESP32)  
Update frequency: **1Hz**

```json
{
  "timestamp": 1712745600000,

  "imu": {
    "accel": { "x": 0.12, "y": -0.03, "z": 9.78 },
    "gyro":  { "x": 1.2, "y": -0.5, "z": 0.1 },
    "pitch": 5.2,
    "roll": -2.1,
    "yaw": 142.5
  },

  "environment": {
    "temperature": 28.5,
    "humidity": 65.2
  },

  "health": {
    "bpm": 72,
    "spo2": 97,
    "body_temp": 36.6,
    "gsr": 3.2
  },

  "location": {
    "lat": 12.969200,
    "lng": 79.155900,
    "accuracy": 5.0
  },

  "battery": {
    "level": 87,
    "charging": false,
    "voltage": 3.82
  },

  "actuators": {
    "motor_left":  { "active": true,  "pwm": 180 },
    "motor_right": { "active": false, "pwm": 0 },
    "leds": [true, false, true, false]
  },

  "source": {
    "imu": "real",
    "temperature": "real",
    "humidity": "real",
    "bpm": "simulated",
    "spo2": "simulated",
    "body_temp": "simulated",
    "gsr": "simulated",
    "gps_lat": "simulated",
    "gps_lng": "simulated",
    "battery": "simulated"
  },

  "device_id": "haptic_belt_001",
  "firmware_version": "1.0.0",
  "uptime_ms": 123456
}
```

### Field Reference

| Field | Type | Unit | Range | Source |
|-------|------|------|-------|--------|
| `imu.accel.x/y/z` | float | g | -2 to 2 | MPU6050 |
| `imu.gyro.x/y/z` | float | °/s | -250 to 250 | MPU6050 |
| `imu.pitch` | float | ° | -90 to 90 | Computed |
| `imu.roll` | float | ° | -90 to 90 | Computed |
| `imu.yaw` | float | ° | 0 to 360 | Gyro integrated |
| `environment.temperature` | float | °C | 15 to 45 | DHT22 |
| `environment.humidity` | float | % | 20 to 95 | DHT22 |
| `health.bpm` | int | bpm | 40 to 180 | Simulated |
| `health.spo2` | int | % | 85 to 100 | Simulated |
| `health.body_temp` | float | °C | 35.5 to 39.5 | Simulated |
| `health.gsr` | float | µS | 0.5 to 10 | Simulated |
| `location.lat` | float | ° | ~12.96-12.98 | Simulated |
| `location.lng` | float | ° | ~79.15-79.17 | Simulated |
| `battery.level` | int | % | 0 to 100 | Simulated |

---

## `/belt_commands` — Device Commands

Written by: **Web Dashboard** or **Android App**  
Read by: **ESP32 Firmware** (polled at 1Hz)

```json
{
  "mode": "guide_home",
  "destination": {
    "lat": 12.9692,
    "lng": 79.1559
  },
  "alert_level": "normal",
  "led_pattern": "navigation",
  "updated_at": 1712745600000,
  "source": "web"
}
```

### Mode Values

| Mode | Description | Motor Behavior | LED Pattern |
|------|-------------|----------------|-------------|
| `idle` | Standby | All OFF | All OFF |
| `guide_home` | Navigation active | Directional haptic | LED 1,2 ON |
| `panic` | Emergency | Both MAX (255) | All blink fast |

---

## `/belt_history` — Historical Entries

Written by: **Simulation Engine** (every 5 seconds)  
Read by: **Android App** (AlertHistoryActivity)

```json
{
  "-NxABC123": {
    "timestamp": 1712745600000,
    "bpm": 72,
    "spo2": 97,
    "body_temp": 36.6,
    "gsr": 3.2,
    "location": { "lat": 12.9692, "lng": 79.1559 },
    "battery": 87
  }
}
```

---

## ESP32 → Firebase JSON Payload (HTTP PUT)

The firmware builds this payload in `taskPushTelemetry()`:

```cpp
// Endpoint: PUT https://haptic-ada-default-rtdb.firebaseio.com/belt_telemetry.json?auth=API_KEY
// Content-Type: application/json
// Body: (same structure as /belt_telemetry above)
```

## Firebase Security Rules (Recommended)

```json
{
  "rules": {
    "belt_telemetry": {
      ".read": true,
      ".write": true
    },
    "belt_commands": {
      ".read": true,
      ".write": true
    },
    "belt_history": {
      ".read": true,
      ".write": true
    }
  }
}
```

> **Note**: For production, add authentication rules. Current config is open for development.
