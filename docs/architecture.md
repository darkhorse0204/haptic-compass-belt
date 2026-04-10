# Haptic Compass Belt — Architecture Documentation

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    LAYER 4: APPLICATIONS                        │
│                                                                 │
│  ┌──────────────────────┐    ┌──────────────────────┐          │
│  │   Web Dashboard       │    │   Android App         │          │
│  │   (Vite + Vanilla JS) │    │   (Java + Firebase)   │          │
│  │                       │    │                       │          │
│  │  ┌─────────────────┐ │    │  ┌─────────────────┐ │          │
│  │  │ Simulation Engine│ │    │  │ MainActivity     │ │          │
│  │  │ Circuit Visualizer│ │    │  │ MapActivity      │ │          │
│  │  │ Sensor Panel     │ │    │  │ HealthMonitor    │ │          │
│  │  │ Live Charts      │ │    │  │ ControlPanel     │ │          │
│  │  │ OLA Map View     │ │    │  │ AlertHistory     │ │          │
│  │  │ Control Panel    │ │    │  │                  │ │          │
│  │  └─────────────────┘ │    │  └─────────────────┘ │          │
│  └──────────┬───────────┘    └──────────┬───────────┘          │
│             │                           │                       │
└─────────────┼───────────────────────────┼───────────────────────┘
              │         Firebase          │
┌─────────────┼───────────────────────────┼───────────────────────┐
│             ▼     LAYER 3: CLOUD        ▼                       │
│  ┌──────────────────────────────────────────────┐              │
│  │         Firebase Realtime Database            │              │
│  │                                               │              │
│  │  /belt_telemetry ──── Real-time sensor data   │              │
│  │  /belt_commands  ──── Mode + destination      │              │
│  │  /belt_history   ──── Append-only log         │              │
│  └──────────────────────┬───────────────────────┘              │
└─────────────────────────┼───────────────────────────────────────┘
                          │ HTTP REST (WiFi)
┌─────────────────────────┼───────────────────────────────────────┐
│                         ▼   LAYER 2: NETWORK                    │
│              ESP32 WiFi (802.11 b/g/n)                          │
│              HTTP PUT/GET to Firebase REST API                   │
└─────────────────────────┬───────────────────────────────────────┘
                          │
┌─────────────────────────┼───────────────────────────────────────┐
│                         ▼   LAYER 1: EDGE                       │
│                                                                 │
│  ┌──────────────────────────────────────────────┐              │
│  │              ESP32 NodeMCU-32S                │              │
│  │                                               │              │
│  │  REAL SENSORS:            ACTUATORS:           │              │
│  │  ┌──────────┐            ┌──────────┐         │              │
│  │  │ MPU6050  │ I2C        │ Motor L  │ GPIO16  │              │
│  │  │ (IMU)    │ GPIO21/22  │ Motor R  │ GPIO17  │              │
│  │  └──────────┘            └──────────┘         │              │
│  │  ┌──────────┐            ┌──────────┐         │              │
│  │  │ DHT22    │ GPIO4      │ LED 1-4  │ GPIO25  │              │
│  │  │ (T/H)    │            │          │ 26/27/14│              │
│  │  └──────────┘            └──────────┘         │              │
│  └──────────────────────────────────────────────┘              │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow Pipeline

```
[User Input / Real Sensor]
        │
        ▼
[Simulation Engine]           ← Web Dashboard
  • REAL mode: read Firebase
  • MANUAL mode: UI input
  • RANDOM mode: OU process
        │
        ▼
[Firebase RTDB]               ← Cloud Layer
  /belt_telemetry (1Hz)
  /belt_history (5s)
  /belt_commands
        │
        ├──────────────────────────────┐
        ▼                              ▼
[ESP32 Firmware]              [Android App]
  • Read commands               • Display vitals
  • Execute actuators           • Send commands
        │                              │
        ▼                              ▼
[Physical Actuators]          [Caregiver View]
  • Motors vibrate               • Health charts
  • LEDs indicate                • Map tracking
        │                              │
        ▼                              │
[Visual Feedback]             ◄────────┘
  • Circuit SVG animation
  • Wire color changes
  • Motor pulse animation
  • LED glow effects
```

## Module Dependency Graph

```
main.js
 ├── firebase-sync.js          (Firebase RTDB connection)
 ├── simulation-engine.js      (Digital twin core)
 │    └── firebase-sync.js     (reads/writes telemetry)
 ├── circuit-visualizer.js     (SVG schematic)
 │    └── circuit-components.js (component library)
 ├── sensor-panel.js           (UI controls)
 │    └── simulation-engine.js (mode/value control)
 ├── charts.js                 (Chart.js streaming)
 ├── map-view.js               (OLA Maps / fallback)
 │    └── navigation-engine.js (bearing computation)
 └── control-panel.js          (command publishing)
      ├── firebase-sync.js     (publish commands)
      ├── simulation-engine.js (actuator control)
      └── navigation-engine.js (motor mapping)
```

## Simulation Engine Modes

| Mode | Behavior | Source Tag | Circuit Color |
|------|----------|-----------|---------------|
| REAL | Read from Firebase (ESP32) | `real` | 🟢 Green |
| MANUAL | Hold UI-set value | `manual` | 🔵 Blue |
| RANDOM | Ornstein-Uhlenbeck process | `simulated` | 🟡 Yellow |
| FAULT | Emit NaN, trigger alerts | `fault` | 🔴 Red |

## Navigation Algorithm

1. **Bearing**: Haversine formula from current GPS → destination
2. **Heading**: Gyro Z integration (no magnetometer) with EMA smoothing (α=0.3)
3. **Error**: `((bearing - heading) + 540) % 360 - 180` → range [-180°, +180°]
4. **Deadzone**: |error| < 15° → both motors gentle pulse (80/255)
5. **Motor Mapping**: Proportional intensity = `min(255, |error| / 90° × 255)`
   - error > 0 → right motor only
   - error < 0 → left motor only
6. **Arrival**: distance < 10m → both motors gentle + chase LED pattern
