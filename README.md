# 🧭 Haptic Compass Belt — Digital Twin System
By Ansh Jerath, Arnav Mishra & Dhruv Asodaria

> **Production-grade digital twin ecosystem for a wearable dementia-care navigation belt.**  
> Fuses a real-time ESP32 edge device, an Orchestrator Web Dashboard, and an Android Caregiver application, fully synchronized over Firebase RTDB.

![System Architecture Overview](https://img.shields.io/badge/Architecture-Digital_Twin-blue) ![Firmware](https://img.shields.io/badge/Firmware-ESP32_C++-red) ![Frontend](https://img.shields.io/badge/Frontend-Vite_JS-yellow) ![App](https://img.shields.io/badge/App-Android_Java-green)

---

## 🌟 Executive Summary & Innovation

The **Haptic Compass Belt** is engineered to guide wearers (e.g., dementia patients) unobtrusively using localized haptic/visual feedback. It seamlessly links an **ESP32 Edge Device**, a **Firebase Cloud Backend**, an **Android Caregiver App**, and a **Web Digital Twin Simulation**.

### Key Innovations:
1. **Headless Navigation & Smoothing:** Bypasses traditional magnetometers by aggressively integrating the MPU6050's Gyro Z-axis via an Exponential Moving Average (EMA) filter. Bearings are calculated via the Haversine formula, collapsing error margins natively into `[-180°, +180°]` limits mapped directly to motor PWM or LED indications.
2. **Ornstein–Uhlenbeck Digital Twin:** If hardware drops offline, the massive Vite JS Simulation Engine maintains state integrity using mean-reverting stochastic algorithms, smoothly generating and predicting SpO2, BPM, and GPS data mimicking real life.
3. **Choreographed Event State:** System executes a precise, reproducible testing loop synchronized at 1Hz where Android triggers a remote `guide_home` event, and the simulation mimics a flawless linear walk perfectly matched by the hardware.

---

## 📁 System Ecosystem
```text
IOT/
├── web/                        # Web Dashboard (Digital Twin & Orchestrator via Vite)
├── firmware/                   # C++ ESP32 Firmware (Motor & LED configurations)
├── android/HapticBeltApp/      # Native Java Caregiver Client (Firebase & OLA Maps)
└── docs/                       # Wiring Diagrams & Architecture schemas
```

---

## 🔧 ESP32 Hardware & Flashing Guide

*(This build represents the **LED-Only Debug Setup**. If attaching physical motors, swap out `GPIO 16 / 17` for 2N2222 NPN mapped circuits.)*

### Wiring Setup
```text
ESP32 NodeMCU-32S (38-pin)
├── MPU6050 (6-Axis IMU)
│   ├── SDA  → GPIO 21
│   ├── SCL  → GPIO 22
│   ├── VCC  → 3.3V
│   └── GND  → GND
├── DHT22 (Temp/Humidity)
│   ├── DATA → GPIO 4 (+ 4.7kΩ or 10kΩ pull-up to 3.3V)
│   ├── VCC  → 3.3V
│   └── GND  → GND
└── 4× LEDs  (Visual debug tracking)
    ├── GPIO 16 → White LED → GND
    ├── GPIO 17 → Green LED → GND
    ├── GPIO 18 → Red LED   → GND
    └── GPIO 19 → Green LED → GND
```

> [!WARNING]
> **LED Current Protection:** Always use a **220Ω resistor** in series with each LED to limit the current. Proceeding without one risks severely burning out your LED or permanently damaging the ESP32's underlying GPIO pin (max safe draw represents 12mA).

---

### Step-by-Step Flashing

#### 1. Arduino IDE Preparations
1. Install **[Arduino IDE 2.x](https://www.arduino.cc/en/software)**.
2. Under **File > Preferences > Additional Board Manager URLs**, inject: 
   `https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json`
3. Under **Tools > Boards Manager**, install **"esp32 by Espressif Systems"**.

#### 2. Library Installation
Open **Sketch > Include Library > Manage Libraries** and install the latest versions of:
* `ArduinoJson` (by Benoît Blanchon)
* `Adafruit MPU6050` (Ensure you install ALL dependencies like `Adafruit Unified Sensor` and `Adafruit BusIO`)
* `DHT sensor library` (by Adafruit)

#### 3. Setup WiFi Security Credentials
> [!CAUTION]  
> Execute this step prior to flashing.

Access `firmware/config.h` and target **lines 12-13**:
```cpp
#define WIFI_SSID       "YOUR_ACTUAL_WIFI_NAME"
#define WIFI_PASSWORD   "YOUR_ACTUAL_WIFI_PASSWORD"
```

#### 4. Board Flash Configurations
Plug your ESP32 in via USB. Verify under **Tools**:
| Setting | Specification |
|---------|---------------|
| Board | ESP32 Dev Module |
| Port  | Select active COM Port |
| Upload Speed | 921600 |
| CPU Frequency| 240MHz |

1. Open `firmware/haptic_belt.ino`.
2. Hit the **Upload (→)** button.
3. *Note: If stuck indexing `Connecting........___`, depress the physical **BOOT** button on your ESP32 for 2 seconds.*
4. Upon **Done uploading**, fire up the **Serial Monitor (115200 baud)** to ensure initialization strings print properly.

---

## ☁️ Running the Architecture Apps

### 1. The Web Twin Dashboard (Vite)
Responsible for monitoring the ESP32 telemetry natively and generating simulation logic parameters.
```bash
cd web
npm install
npx vite --port 3000
```
*Access via `http://localhost:3000`. You should immediately see the hardware pushing REAL metric status pills within the dashboard.*

### 2. Android Caregiver Client
Responsible for OLA Maps route tracking and commanding the ESP32 to trigger navigation workflows remotely.
1. Load `android/HapticBeltApp/` into **Android Studio**.
2. Run standard **Gradle Sync**.
3. **Crucial:** Validate `google-services.json` operates root-level inside the `app/` environment folder.
4. Mount to an executing Emulator (Min API 26) or live Android hardware connected over USB Debugging.

---

## 🎯 Verification and Troubleshooting 

**What To Expect Upon Synchronization:**
- **ESP32 Edge:** Will run an initial 4-LED sequential chase. Once connected successfully, it flashes all LEDs thrice. Solid green implies operational readiness.
- **Web Simulation:** MPU6050 & DHT22 pill indicators auto-swap dynamically to green `"REAL"`. Background physiological signs remain colored `"SIMULATED"`.
- **Firebase Validation:** `/belt_telemetry` cycles real payloads every 1Hz actively logging parameters.

**Troubleshooting Tree:**
* *Cannot locate COM Port?* Ensure installation of **CP2102** or **CH340** serial USB driver protocols natively.
* *IMU outputs 0.00 / NaN?* Verify SDA/SCL lines haven't been crossed, check internal 3.3V power rails.
* *Failed Firebase Connection / 401 Error?* Ascertain your Firebase Realtime Database parameters in the console are strictly configured to public `true` during development prototyping.
