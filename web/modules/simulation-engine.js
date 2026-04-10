// simulation-engine.js — Digital Twin Core Simulation Engine
// Manages all sensor states with REAL / MANUAL / RANDOM modes

import { writeTelemetry, pushHistory, subscribeTelemetry, subscribeCommands } from './firebase-sync.js';

// --- Sensor Definitions ---
const SENSOR_DEFAULTS = {
  imu_accel_x: { label: 'Accel X', unit: 'g', range: [-2, 2], mean: 0, noise: 0.05, updateHz: 10, real: true },
  imu_accel_y: { label: 'Accel Y', unit: 'g', range: [-2, 2], mean: 0, noise: 0.05, updateHz: 10, real: true },
  imu_accel_z: { label: 'Accel Z', unit: 'g', range: [8, 11], mean: 9.81, noise: 0.1, updateHz: 10, real: true },
  imu_gyro_x:  { label: 'Gyro X', unit: '°/s', range: [-250, 250], mean: 0, noise: 5, updateHz: 10, real: true },
  imu_gyro_y:  { label: 'Gyro Y', unit: '°/s', range: [-250, 250], mean: 0, noise: 5, updateHz: 10, real: true },
  imu_gyro_z:  { label: 'Gyro Z', unit: '°/s', range: [-250, 250], mean: 0, noise: 5, updateHz: 10, real: true },
  imu_pitch:   { label: 'Pitch', unit: '°', range: [-90, 90], mean: 5, noise: 2, updateHz: 10, real: true },
  imu_roll:    { label: 'Roll', unit: '°', range: [-90, 90], mean: -1, noise: 2, updateHz: 10, real: true },
  imu_yaw:     { label: 'Yaw', unit: '°', range: [0, 360], mean: 180, noise: 3, updateHz: 10, real: true },
  temperature: { label: 'Ambient Temp', unit: '°C', range: [15, 45], mean: 28, noise: 0.3, updateHz: 0.5, real: true },
  humidity:    { label: 'Humidity', unit: '%', range: [20, 95], mean: 60, noise: 1, updateHz: 0.5, real: true },
  bpm:         { label: 'Heart Rate', unit: 'bpm', range: [40, 180], mean: 72, noise: 2, updateHz: 1, real: false },
  spo2:        { label: 'SpO2', unit: '%', range: [85, 100], mean: 97, noise: 0.5, updateHz: 1, real: false },
  body_temp:   { label: 'Body Temp', unit: '°C', range: [35.5, 39.5], mean: 36.6, noise: 0.1, updateHz: 0.2, real: false },
  gsr:         { label: 'GSR (Stress)', unit: 'µS', range: [0.5, 10], mean: 3, noise: 0.3, updateHz: 1, real: false },
  gps_lat:     { label: 'Latitude', unit: '°', range: [12.96, 12.98], mean: 12.9692, noise: 0.0001, updateHz: 1, real: false },
  gps_lng:     { label: 'Longitude', unit: '°', range: [79.15, 79.17], mean: 79.1559, noise: 0.0001, updateHz: 1, real: false },
  battery:     { label: 'Battery', unit: '%', range: [0, 100], mean: 85, noise: 0, updateHz: 0.1, real: false },
};

class SimulationEngine {
  constructor() {
    this.sensors = {};
    this.actuators = {
      motor_left: { active: false, pwm: 0 },
      motor_right: { active: false, pwm: 0 },
      leds: [false, false, false, false]
    };
    this.running = false;
    this.intervalId = null;
    this.tickCount = 0;
    this.historyInterval = 5; // push to history every N seconds
    this.listeners = [];
    this.firebaseData = null; // latest from Firebase (for REAL mode)
    this.commandData = null; // latest from Firebase Commands
    this._batteryDecayRate = 0.01; // % per tick
    this._lastHistoryPush = 0;
    
    this._initSensors();
  }

  _initSensors() {
    for (const [id, def] of Object.entries(SENSOR_DEFAULTS)) {
      this.sensors[id] = {
        id,
        label: def.label,
        unit: def.unit,
        mode: def.real ? 'REAL' : 'RANDOM', // default: real sensors → REAL, simulated → RANDOM
        value: def.mean,
        range: [...def.range],
        mean: def.mean,
        noise: def.noise,
        updateHz: def.updateHz,
        lastUpdate: 0,
        latencyMs: def.real ? 0 : Math.floor(Math.random() * 50),
        fault: false,
        source: def.real ? 'real' : 'simulated',
        isRealHardware: def.real,
        history: [],
        _tickAccumulator: 0,
      };
    }
  }

  // Subscribe to state changes
  onUpdate(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  _notify() {
    const state = this.getState();
    this.listeners.forEach(cb => cb(state));
  }

  // --- Value Generators ---

  // Ornstein-Uhlenbeck process (mean-reverting random walk)
  _generateOU(sensor, dt) {
    const theta = 0.15; // mean reversion speed
    const sigma = sensor.noise;
    const dW = (Math.random() - 0.5) * 2 * Math.sqrt(dt);
    const newVal = sensor.value + theta * (sensor.mean - sensor.value) * dt + sigma * dW;
    return Math.max(sensor.range[0], Math.min(sensor.range[1], newVal));
  }

  // Physiological BPM generator (with stress events)
  _generateBPM(sensor, dt) {
    // Occasional stress spikes
    if (Math.random() < 0.002) {
      sensor._stressTarget = 100 + Math.random() * 40;
      sensor._stressDuration = 10 + Math.random() * 20;
    }
    if (sensor._stressDuration > 0) {
      sensor._stressDuration -= dt;
      const target = sensor._stressTarget || 72;
      sensor.mean = target;
    } else {
      sensor.mean = 72;
    }
    return this._generateOU(sensor, dt);
  }

  // SpO2 generator (mostly stable, occasional dips)
  _generateSpO2(sensor, dt) {
    if (Math.random() < 0.005) {
      return Math.max(sensor.range[0], sensor.value - 2 - Math.random() * 3);
    }
    const target = 97;
    return sensor.value + (target - sensor.value) * 0.1 * dt + (Math.random() - 0.5) * 0.3;
  }

  // GPS brownian motion OR precise choreographed linear walk
  _generateGPS(sensor, dt) {
    if (this.commandData && this.commandData.mode === 'guide_home' && this.commandData.updated_at) {
      // Linear Demo Walk mapping!
      const elapsed = Date.now() - this.commandData.updated_at;
      const destLat = 12.9692;
      const destLng = 79.1559;
      const K = 0.000009; // Degrees per meter
      
      // Waypoints: elapsedMs, Y-offset (North/South), X-offset (East/West)
      // Path: Start at (0, -300)
      // 50m Left (West)   [t=2083]  -> (-50, -300)
      // 100m Straight     [t=6250]  -> (-50, -200)
      // 50m Right (East)  [t=8333]  -> (0, -200)
      // 100m Back (South) [t=12500] -> (0, -300)
      // 300m Straight     [t=25000] -> (0, 0) (Arrived!)
      const wp = [
        [0,     -300,   0],
        [2083,  -300, -50],
        [6250,  -200, -50],
        [8333,  -200,   0],
        [12500, -300,   0],
        [25000, 0,      0]
      ];
      
      if (elapsed >= 25000) return sensor.id === 'gps_lat' ? destLat : destLng;
      
      for (let i = 0; i < wp.length - 1; i++) {
        if (elapsed >= wp[i][0] && elapsed <= wp[i+1][0]) {
          const segElapsed = elapsed - wp[i][0];
          const segDuration = wp[i+1][0] - wp[i][0];
          const progress = segElapsed / segDuration;
          
          if (sensor.id === 'gps_lat') {
            const currentY = wp[i][1] + (wp[i+1][1] - wp[i][1]) * progress;
            return destLat + (currentY * K);
          } else {
            const currentX = wp[i][2] + (wp[i+1][2] - wp[i][2]) * progress;
            return destLng + (currentX * K);
          }
        }
      }
    }
    
    // Normal brownian motion if not guiding home
    const step = sensor.noise * (Math.random() - 0.5) * 2;
    let newVal = sensor.value + step;
    // Soft boundary — push back towards mean near edges
    const distFromMean = newVal - sensor.mean;
    const maxDrift = (sensor.range[1] - sensor.range[0]) / 2;
    if (Math.abs(distFromMean) > maxDrift * 0.8) {
      newVal -= distFromMean * 0.1;
    }
    return Math.max(sensor.range[0], Math.min(sensor.range[1], newVal));
  }

  // Battery linear decay
  _generateBattery(sensor, dt) {
    const newVal = sensor.value - this._batteryDecayRate * dt;
    if (newVal <= 0) return 0;
    return newVal;
  }

  // Route to appropriate generator
  _generateValue(sensor, dt) {
    switch (sensor.id) {
      case 'bpm': return this._generateBPM(sensor, dt);
      case 'spo2': return this._generateSpO2(sensor, dt);
      case 'gps_lat':
      case 'gps_lng': return this._generateGPS(sensor, dt);
      case 'battery': return this._generateBattery(sensor, dt);
      default: return this._generateOU(sensor, dt);
    }
  }

  // --- Main Simulation Tick ---
  tick(dt = 1) {
    this.tickCount++;
    const now = Date.now();

    for (const sensor of Object.values(this.sensors)) {
      // Check update frequency
      sensor._tickAccumulator += dt;
      const updateInterval = 1 / sensor.updateHz;
      if (sensor._tickAccumulator < updateInterval) continue;
      sensor._tickAccumulator = 0;

      // Fault injection
      if (sensor.fault) {
        sensor.value = NaN;
        sensor.source = 'fault';
        sensor.lastUpdate = now;
        continue;
      }

      switch (sensor.mode) {
        case 'REAL':
          // Pull from Firebase data
          if (this.firebaseData) {
            const realVal = this._extractRealValue(sensor.id, this.firebaseData);
            if (realVal !== null && realVal !== undefined) {
              sensor.value = realVal;
              sensor.source = 'real';
            } else {
              // Fallback to simulation if real data unavailable
              sensor.value = this._generateValue(sensor, dt);
              sensor.source = 'simulated_fallback';
            }
          } else {
            sensor.value = this._generateValue(sensor, dt);
            sensor.source = 'simulated_fallback';
          }
          break;

        case 'MANUAL':
          // Value set by UI, don't change
          sensor.source = 'manual';
          break;

        case 'RANDOM':
          // Apply latency simulation
          if (sensor.latencyMs > 0) {
            setTimeout(() => {
              sensor.value = this._generateValue(sensor, dt);
              sensor.source = 'simulated';
            }, sensor.latencyMs);
          } else {
            sensor.value = this._generateValue(sensor, dt);
            sensor.source = 'simulated';
          }
          break;
      }

      sensor.lastUpdate = now;

      // Maintain rolling history (last 120 entries)
      sensor.history.push({ t: now, v: sensor.value });
      if (sensor.history.length > 120) sensor.history.shift();
    }

    // Push to Firebase at 1Hz
    if (this.tickCount % 1 === 0) {
      this._pushToFirebase();
    }

    // Push to history every historyInterval seconds
    if (now - this._lastHistoryPush > this.historyInterval * 1000) {
      this._pushToHistory();
      this._lastHistoryPush = now;
    }
    
    // --- Video Demo LED Choreography ---
    this._demoDirection = null;
    if (this.commandData && this.commandData.mode === 'guide_home' && this.commandData.updated_at) {
      const elapsed = now - this.commandData.updated_at;
      
      if (elapsed < 25000) {
        // Random blinking independent of direction!
        if (!this._lastRandomTick || now - this._lastRandomTick >= 250) {
          this._lastRandomTick = now;
          this.actuators.leds = [false, false, false, false];
          const numToLight = Math.floor(Math.random() * 2) + 1;
          for(let i = 0; i < numToLight; i++) {
            this.actuators.leds[Math.floor(Math.random() * 4)] = true;
          }
        }
        
        // Retain HUD text for GPS visualization video requirements
        if (elapsed < 2083) this._demoDirection = "LEFT";
        else if (elapsed < 6250) this._demoDirection = "STRAIGHT";
        else if (elapsed < 8333) this._demoDirection = "RIGHT";
        else if (elapsed < 12500) this._demoDirection = "BACKWARD";
        else this._demoDirection = "STRAIGHT";
      } else {
        // Arrived chase sequence (150ms per led)
        const chaseStep = Math.floor(elapsed / 150) % 4;
        this.actuators.leds = [false, false, false, false];
        this.actuators.leds[chaseStep] = true;
        this._demoDirection = "✅ ARRIVED";
      }
    } else if (this.commandData && this.commandData.mode === 'panic') {
       // Panic blink
       const blink = Math.floor(now / 50) % 2 === 0;
       this.actuators.leds = [blink, blink, blink, blink];
    } else {
       this.actuators.leds = [false, false, false, false];
    }

    this._notify();
  }

  // Extract real value from Firebase telemetry payload
  _extractRealValue(sensorId, data) {
    const mappings = {
      'imu_accel_x': () => data?.imu?.accel?.x,
      'imu_accel_y': () => data?.imu?.accel?.y,
      'imu_accel_z': () => data?.imu?.accel?.z,
      'imu_gyro_x':  () => data?.imu?.gyro?.x,
      'imu_gyro_y':  () => data?.imu?.gyro?.y,
      'imu_gyro_z':  () => data?.imu?.gyro?.z,
      'imu_pitch':   () => data?.imu?.pitch,
      'imu_roll':    () => data?.imu?.roll,
      'imu_yaw':     () => data?.imu?.yaw,
      'temperature': () => data?.environment?.temperature,
      'humidity':    () => data?.environment?.humidity,
      'bpm':         () => data?.health?.bpm,
      'spo2':        () => data?.health?.spo2,
      'body_temp':   () => data?.health?.body_temp,
      'gsr':         () => data?.health?.gsr,
      'gps_lat':     () => data?.location?.lat,
      'gps_lng':     () => data?.location?.lng,
      'battery':     () => data?.battery?.level,
    };
    const getter = mappings[sensorId];
    return getter ? getter() : null;
  }

  // Build Firebase telemetry payload from current state
  _buildPayload() {
    const s = this.sensors;
    return {
      imu: {
        accel: { x: s.imu_accel_x.value, y: s.imu_accel_y.value, z: s.imu_accel_z.value },
        gyro: { x: s.imu_gyro_x.value, y: s.imu_gyro_y.value, z: s.imu_gyro_z.value },
        pitch: s.imu_pitch.value,
        roll: s.imu_roll.value,
        yaw: s.imu_yaw.value
      },
      environment: {
        temperature: round2(s.temperature.value),
        humidity: round2(s.humidity.value)
      },
      health: {
        bpm: Math.round(s.bpm.value),
        spo2: Math.round(s.spo2.value),
        body_temp: round2(s.body_temp.value),
        gsr: round2(s.gsr.value)
      },
      location: {
        lat: round6(s.gps_lat.value),
        lng: round6(s.gps_lng.value),
        accuracy: 5.0
      },
      battery: {
        level: Math.round(s.battery.value),
        charging: false,
        voltage: round2(3.3 + (s.battery.value / 100) * 0.9)
      },
      actuators: { ...this.actuators },
      source: Object.fromEntries(
        Object.entries(this.sensors).map(([id, s]) => [id, s.source])
      ),
      device_id: 'haptic_belt_001',
      firmware_version: '1.0.0'
    };
  }

  _pushToFirebase() {
    const payload = this._buildPayload();
    
    // Explicitly delete sensors that the ESP32 hardware owns!
    // Since Firebase update() is used, these values won't be replaced by the simulator,
    // allowing the Dashboard (Health/GPS) and ESP32 (IMU/Temp) to peacefully coexist.
    delete payload.imu;
    delete payload.environment;
    
    writeTelemetry(payload);
  }

  _pushToHistory() {
    const s = this.sensors;
    pushHistory({
      bpm: Math.round(s.bpm.value),
      spo2: Math.round(s.spo2.value),
      body_temp: round2(s.body_temp.value),
      location: { lat: round6(s.gps_lat.value), lng: round6(s.gps_lng.value) },
      battery: Math.round(s.battery.value),
      gsr: round2(s.gsr.value)
    });
  }

  // --- Public API ---

  start(intervalMs = 1000) {
    if (this.running) return;
    this.running = true;
    this._lastHistoryPush = Date.now();
    
    // Set initial mean for IDLE mode (Wander 300 meters South of Home)
    const destLat = 12.9692;
    const destLng = 79.1559;
    this.sensors['gps_lat'].mean = destLat - (300 * 0.000009);
    this.sensors['gps_lat'].value = destLat - (300 * 0.000009);
    this.sensors['gps_lng'].mean = destLng;
    this.sensors['gps_lng'].value = destLng;
    
    this.intervalId = setInterval(() => this.tick(intervalMs / 1000), intervalMs);
    
    // Listen for real data from Firebase
    subscribeTelemetry((data) => {
      this.firebaseData = data;
    });
    
    subscribeCommands((cmd) => {
      this.commandData = cmd;
    });
    
    console.log('[SimEngine] Started at', intervalMs, 'ms interval');
  }

  stop() {
    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('[SimEngine] Stopped');
  }

  // Set sensor mode
  setSensorMode(sensorId, mode) {
    if (this.sensors[sensorId] && ['REAL', 'MANUAL', 'RANDOM'].includes(mode)) {
      this.sensors[sensorId].mode = mode;
    }
  }

  // Set manual value
  setManualValue(sensorId, value) {
    if (this.sensors[sensorId]) {
      this.sensors[sensorId].value = parseFloat(value);
      this.sensors[sensorId].mode = 'MANUAL';
    }
  }

  // Toggle fault injection
  setFault(sensorId, faulted) {
    if (this.sensors[sensorId]) {
      this.sensors[sensorId].fault = !!faulted;
    }
  }

  // Set all sensors to a mode
  setAllModes(mode) {
    for (const sensor of Object.values(this.sensors)) {
      if (['REAL', 'MANUAL', 'RANDOM'].includes(mode)) {
        sensor.mode = mode;
      }
    }
  }

  // Reset all faults
  resetFaults() {
    for (const sensor of Object.values(this.sensors)) {
      sensor.fault = false;
    }
  }

  // Set actuator state
  setMotor(side, pwm) {
    if (side === 'left') {
      this.actuators.motor_left = { active: pwm > 0, pwm };
    } else if (side === 'right') {
      this.actuators.motor_right = { active: pwm > 0, pwm };
    }
  }

  setLed(index, state) {
    if (index >= 0 && index < 4) {
      this.actuators.leds[index] = !!state;
    }
  }

  // Get full state snapshot
  getState() {
    return {
      sensors: { ...this.sensors },
      actuators: { ...this.actuators },
      running: this.running,
      tickCount: this.tickCount,
      timestamp: Date.now()
    };
  }

  // Get single sensor
  getSensor(id) {
    return this.sensors[id] || null;
  }

  // Get sensors grouped by category
  getSensorsByCategory() {
    return {
      imu: ['imu_accel_x', 'imu_accel_y', 'imu_accel_z', 'imu_gyro_x', 'imu_gyro_y', 'imu_gyro_z', 'imu_pitch', 'imu_roll', 'imu_yaw'],
      environment: ['temperature', 'humidity'],
      health: ['bpm', 'spo2', 'body_temp', 'gsr'],
      location: ['gps_lat', 'gps_lng'],
      power: ['battery']
    };
  }
}

// Utility
function round2(v) { return Math.round(v * 100) / 100; }
function round6(v) { return Math.round(v * 1000000) / 1000000; }

// Singleton
const engine = new SimulationEngine();
export default engine;
export { SimulationEngine, SENSOR_DEFAULTS };
