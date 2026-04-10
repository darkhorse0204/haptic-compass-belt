# Haptic Compass Belt — Digital Twin System

> Production-grade digital twin for a wearable dementia-care navigation belt.  
> Real ESP32 hardware + Web simulation + Android caregiver app, synchronized via Firebase.

## 🏗️ System Architecture

```
┌───────────┐     ┌───────────┐     ┌───────────┐
│ Web       │     │ Firebase  │     │ Android   │
│ Dashboard │◄───►│ RTDB      │◄───►│ App       │
│ (Vite)    │     │ (Cloud)   │     │ (Java)    │
└───────────┘     └─────┬─────┘     └───────────┘
                        │
                  ┌─────┴─────┐
                  │ ESP32     │
                  │ Firmware  │
                  └───────────┘
```

## 📁 Project Structure

```
IOT/
├── web/                        # Web Dashboard (Vite + Vanilla JS)
│   ├── index.html              # Dashboard layout
│   ├── style.css               # Design system (dark theme)
│   ├── main.js                 # Orchestrator
│   └── modules/
│       ├── simulation-engine.js    # Ornstein-Uhlenbeck digital twin
│       ├── circuit-visualizer.js   # Interactive SVG schematic
│       ├── circuit-components.js   # Component library
│       ├── sensor-panel.js         # REAL/MANUAL/RANDOM controls
│       ├── charts.js               # Chart.js streaming
│       ├── map-view.js             # OLA Maps integration
│       ├── control-panel.js        # Device command UI
│       ├── navigation-engine.js    # Haversine + motor mapping
│       └── firebase-sync.js        # Firebase RTDB layer
│
├── firmware/                   # ESP32 Arduino Firmware (C++)
│   ├── haptic_belt.ino         # Main entry (setup/loop)
│   ├── config.h                # All configuration
│   ├── task_scheduler.h/.cpp   # Non-blocking scheduler
│   ├── sensor_mpu6050.h/.cpp   # IMU driver + complementary filter
│   ├── sensor_dht22.h/.cpp     # Temperature/humidity driver
│   ├── actuator_motors.h/.cpp  # PWM motor control
│   ├── actuator_leds.h/.cpp    # LED patterns
│   ├── firebase_client.h/.cpp  # HTTP REST client
│   └── navigation.h/.cpp      # Bearing + motor mapping
│
├── android/HapticBeltApp/      # Android Caregiver App (Java)
│   ├── app/src/main/
│   │   ├── AndroidManifest.xml
│   │   ├── java/com/ada/hapticbelt/
│   │   │   ├── MainActivity.java        # Dashboard
│   │   │   ├── MapActivity.java         # OLA Maps tracking
│   │   │   ├── HealthMonitorActivity.java  # Live charts
│   │   │   ├── ControlPanelActivity.java   # Command panel
│   │   │   ├── AlertHistoryActivity.java   # Alert feed
│   │   │   ├── DashboardActivity.java      # Extended view
│   │   │   ├── firebase/
│   │   │   │   ├── FirebaseSync.java       # RTDB singleton
│   │   │   │   └── TelemetryModel.java     # Data model
│   │   │   └── utils/
│   │   │       ├── NavigationUtils.java    # Haversine math
│   │   │       └── AlertManager.java       # Notifications
│   │   └── res/layout/                     # 5 activity layouts
│   └── build.gradle
│
└── docs/                       # Documentation
    ├── architecture.md         # System design
    ├── data-schemas.md         # Firebase JSON schemas
    └── wiring-diagram.md       # Hardware connections
```

## 🚀 Quick Start

### Web Dashboard
```bash
cd web
npm install
npx vite --port 3000
# Open http://localhost:3000
```

### ESP32 Firmware
1. Open `firmware/haptic_belt.ino` in Arduino IDE
2. Install libraries: `Adafruit_MPU6050`, `DHT`, `ArduinoJson`
3. Update `config.h` with your WiFi credentials
4. Select board: `ESP32 Dev Module`
5. Upload

### Android App
1. Open `android/HapticBeltApp/` in Android Studio
2. Copy `google-services.json` to `app/`
3. Build & run on device (min SDK 26)

## 🔧 Hardware

| Component | GPIO | Protocol |
|-----------|------|----------|
| MPU6050 | SDA=21, SCL=22 | I2C |
| DHT22 | GPIO4 | OneWire |
| Motor Left | GPIO16 | PWM (via 2N2222) |
| Motor Right | GPIO17 | PWM (via 2N2222) |
| LED 1-4 | 25, 26, 27, 14 | Digital |

## ☁️ Firebase

- Project: `haptic-ada`
- Database: `haptic-ada-default-rtdb.firebaseio.com`
- Nodes: `/belt_telemetry`, `/belt_commands`, `/belt_history`

## 📍 Default Location

**SJT, VIT Vellore** — 12.9692°N, 79.1559°E

## 🗺️ Maps API

Using **OLA Maps API** (not Google Maps).
