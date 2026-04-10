# Haptic Compass Belt — Wiring Diagram

## Bill of Materials (BOM)

| # | Component | Specification | Qty | Purpose |
|---|-----------|--------------|-----|---------|
| 1 | ESP32 NodeMCU-32S | 38-pin, WiFi+BT | 1 | Main controller |
| 2 | MPU6050 | 6-axis IMU (I2C) | 1 | Motion sensing |
| 3 | DHT22 | Temp + Humidity | 1 | Environment sensing |
| 4 | Coin Vibration Motor | 3V DC, 12mm | 2 | Haptic feedback |
| 5 | 2N2222 NPN Transistor | TO-92 | 2 | Motor drivers |
| 6 | 1N4001 Rectifier Diode | — | 2 | Flyback protection |
| 7 | LED (5mm) | Red, Green, Blue, Yellow | 4 | Visual indicators |
| 8 | 220Ω Resistor | 1/4W | 4 | LED current limiting |
| 9 | 4.7kΩ Resistor | 1/4W | 1 | DHT22 pull-up |
| 10 | Breadboard | 830-point | 1 | Prototyping |
| 11 | Jumper Wires | M-M, M-F | 30+ | Connections |
| 12 | USB Micro-B Cable | — | 1 | Power + programming |

## GPIO Pin Map

```
ESP32 NodeMCU-32S (38-pin)
═══════════════════════════

        ┌───────────────┐
        │   USB Micro   │
        └──────┬────────┘
    3V3 ─┤ 1        38 ├─ GND
    EN  ─┤ 2        37 ├─ GPIO23
 GPIO36 ─┤ 3        36 ├─ GPIO22 ──→ SCL (MPU6050)
 GPIO39 ─┤ 4        35 ├─ GPIO1  (TX)
 GPIO34 ─┤ 5        34 ├─ GPIO3  (RX)
 GPIO35 ─┤ 6        33 ├─ GPIO21 ──→ SDA (MPU6050)
 GPIO32 ─┤ 7        32 ├─ GND
 GPIO33 ─┤ 8        31 ├─ GPIO19
 GPIO25 ─┤ 9 ──→LED1  30 ├─ GPIO18
 GPIO26 ─┤10 ──→LED2  29 ├─ GPIO5
 GPIO27 ─┤11 ──→LED3  28 ├─ GPIO17 ──→ Motor R (via 2N2222)
 GPIO14 ─┤12 ──→LED4  27 ├─ GPIO16 ──→ Motor L (via 2N2222)
 GPIO12 ─┤13        26 ├─ GPIO4  ──→ DHT22 DATA
    GND ─┤14        25 ├─ GPIO0
 GPIO13 ─┤15        24 ├─ GPIO2
  GPIO9 ─┤16        23 ├─ GPIO15
 GPIO10 ─┤17        22 ├─ GPIO8
 GPIO11 ─┤18        21 ├─ GPIO7
    VIN ─┤19        20 ├─ GPIO6
        └───────────────┘
```

## Wiring Connections

### 1. MPU6050 (I2C IMU)

```
MPU6050          ESP32
────────         ─────
VCC    ──────→   3.3V
GND    ──────→   GND
SCL    ──────→   GPIO22
SDA    ──────→   GPIO21
```

**Notes:**
- I2C address: 0x68 (AD0 low)
- Operating voltage: 3.3V (direct from ESP32)
- No external pull-ups needed (MPU6050 has internal)

### 2. DHT22 (Temperature/Humidity)

```
DHT22            ESP32
─────            ─────
Pin 1 (VCC)  ──→ 3.3V
Pin 2 (DATA) ──→ GPIO4
Pin 3 (NC)       (not connected)
Pin 4 (GND)  ──→ GND

Pull-up: 4.7kΩ between Pin 1 (VCC) and Pin 2 (DATA)
```

```
         3.3V
          │
         ┌┤ 4.7kΩ
         └┤
          │
GPIO4 ────┤─── DATA (DHT22 Pin 2)
```

### 3. Motor Left (GPIO16 via 2N2222)

```
                    +5V (VIN)
                      │
                  ┌───┴───┐
                  │ Motor  │
                  │  Left  │
                  └───┬───┘
                      │
            1N4001 ──┤├── (flyback diode, cathode to +5V)
                      │
                 ┌────┘ (Collector)
                 │
            ┌────┤ 2N2222 (NPN)
            │    │
            │    └──── (Emitter → GND)
            │
  GPIO16 ──┤ (Base, via 1kΩ recommended)
```

**Schematic:**
```
+5V ──────┬───────── Motor+ ──── Motor- ──── Collector (2N2222)
          │                                        │
          ├── Cathode ─┤ 1N4001 ├─ Anode ──────────┤
          │                                        │
          │                                  Base ←── GPIO16
          │                                        │
         GND ──────────────────────────── Emitter ─┘
```

### 4. Motor Right (GPIO17 via 2N2222)
Same circuit as Motor Left, using GPIO17.

### 5. LEDs (with 220Ω resistors)

```
GPIO25 ──→ 220Ω ──→ LED1 (Anode) ──→ LED1 (Cathode) ──→ GND
GPIO26 ──→ 220Ω ──→ LED2 (Anode) ──→ LED2 (Cathode) ──→ GND
GPIO27 ──→ 220Ω ──→ LED3 (Anode) ──→ LED3 (Cathode) ──→ GND
GPIO14 ──→ 220Ω ──→ LED4 (Anode) ──→ LED4 (Cathode) ──→ GND
```

## Complete Breadboard Layout

```
         ┌─────────── Power Rails ───────────┐
         │  +5V (RED)    GND (BLUE)          │
         ├───────────────────────────────────┤
         │                                    │
    ┌────┤─── ESP32 (center of breadboard) ──┤────┐
    │    │                                    │    │
    │    │   Left side        Right side      │    │
    │    │   GPIO21──SDA      GPIO16──MotorL  │    │
    │    │   GPIO22──SCL      GPIO17──MotorR  │    │
    │    │   GPIO4───DHT      GPIO25──LED1    │    │
    │    │                    GPIO26──LED2    │    │
    │    │                    GPIO27──LED3    │    │
    │    │                    GPIO14──LED4    │    │
    │    │                                    │    │
    │    │   MPU6050 (left area)              │    │
    │    │   DHT22  (left area)              │    │
    │    │                                    │    │
    │    │   Motors + Transistors (right)     │    │
    │    │   LEDs + Resistors (right)        │    │
    └────┤───────────────────────────────────┤────┘
         │  GND (BLUE)    +5V (RED)          │
         └───────────── Power Rails ─────────┘
```

## Power Budget

| Component | Current Draw | Voltage |
|-----------|-------------|---------|
| ESP32 | ~240mA (WiFi active) | 5V (VIN) or 3.3V |
| MPU6050 | ~3.9mA | 3.3V |
| DHT22 | ~2.5mA (max) | 3.3V |
| Motor (each) | ~80mA (max) | 5V |
| LED (each) | ~15mA | 3.3V |
| **Total** | **~480mA max** | USB 5V |

USB port provides 500mA — sufficient for prototype.
For battery operation, use 18650 Li-ion (3500mAh → ~7 hours).
