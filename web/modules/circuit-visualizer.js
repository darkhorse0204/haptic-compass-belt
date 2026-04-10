// circuit-visualizer.js — Interactive SVG Circuit Schematic Renderer
// v2.0 — Correct pin-to-pin wiring, proper coordinate mapping

import {
  createESP32, createMPU6050, createDHT22,
  createMotorCircuit, createLED, createWire,
  createFilterDefs, createPowerRail, createGroundRail
} from './circuit-components.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const COLOR_REAL = '#00ff88';
const COLOR_SIM  = '#ffcc00';
const COLOR_FAULT = '#ff3344';
const COLOR_INACTIVE = '#333';
const COLOR_MOTOR = '#e040fb';

// ─── Component positions (top-left origin of each group) ───
const LAYOUT = {
  esp:    { x: 350, y: 60 },
  mpu:    { x: 60, y: 80 },
  dht:    { x: 80, y: 310 },
  motorL: { x: 700, y: 50 },
  motorR: { x: 700, y: 210 },
  led1:   { x: 880, y: 70 },
  led2:   { x: 880, y: 160 },
  led3:   { x: 880, y: 250 },
  led4:   { x: 880, y: 340 },
};

// ─── ESP32 pin absolute positions ───
// Left pins at ESP x + 15 (connect point), Right pins at ESP x + 185
// Pin y = ESP.y + localPinY
function espPinLeft(pinY) {
  return { x: LAYOUT.esp.x + 15, y: LAYOUT.esp.y + pinY };
}
function espPinRight(pinY) {
  return { x: LAYOUT.esp.x + 185, y: LAYOUT.esp.y + pinY };
}

// ESP32 left-side pin y-offsets (from createESP32):
// y=60: 3V3, y=75: GND, y=90: GPIO15, y=105: GPIO2,
// y=120: GPIO4, y=135: GPIO16, y=150: GPIO17, y=165: GPIO5,
// y=180: GPIO18, y=195: GPIO19, y=210: GPIO21, y=225: GPIO22
// ESP32 right-side pin y-offsets:
// y=60: GND, y=75: GPIO13, y=90: GPIO12, y=105: GPIO14,
// y=120: GPIO27, y=135: GPIO26, y=150: GPIO25

const ESP_PINS = {
  GPIO4:  espPinLeft(120),
  GPIO16: espPinLeft(135),
  GPIO17: espPinLeft(150),
  GPIO21: espPinLeft(210),
  GPIO22: espPinLeft(225),
  GPIO14: espPinRight(105),
  GPIO27: espPinRight(120),
  GPIO26: espPinRight(135),
  GPIO25: espPinRight(150),
  V3_3:   espPinLeft(60),
  GND_L:  espPinLeft(75),
  GND_R:  espPinRight(60),
};

// MPU6050 pin absolute positions (from createMPU6050 — pins on left side at x=5)
const MPU_PINS = {
  VCC: { x: LAYOUT.mpu.x + 5, y: LAYOUT.mpu.y + 25 },
  GND: { x: LAYOUT.mpu.x + 5, y: LAYOUT.mpu.y + 40 },
  SCL: { x: LAYOUT.mpu.x + 5, y: LAYOUT.mpu.y + 55 },
  SDA: { x: LAYOUT.mpu.x + 5, y: LAYOUT.mpu.y + 70 },
};

// DHT22 pin absolute positions (from createDHT22 — pins at bottom y=60)
const DHT_PINS = {
  VCC:  { x: LAYOUT.dht.x + 15, y: LAYOUT.dht.y + 60 },
  DATA: { x: LAYOUT.dht.x + 40, y: LAYOUT.dht.y + 60 },
  GND:  { x: LAYOUT.dht.x + 65, y: LAYOUT.dht.y + 60 },
};

// Motor transistor base input (from createMotorCircuit — transistor at translate(30,65), base at circle cx=10=40 from group)
const MOTOR_PINS = {
  L_base: { x: LAYOUT.motorL.x + 15, y: LAYOUT.motorL.y + 75 },
  R_base: { x: LAYOUT.motorR.x + 15, y: LAYOUT.motorR.y + 75 },
};

// LED input (from createLED — LED body top at y=0, anode at ~x=10,y=0)
const LED_PINS = {
  led1: { x: LAYOUT.led1.x + 10, y: LAYOUT.led1.y + 46 },
  led2: { x: LAYOUT.led2.x + 10, y: LAYOUT.led2.y + 46 },
  led3: { x: LAYOUT.led3.x + 10, y: LAYOUT.led3.y + 46 },
  led4: { x: LAYOUT.led4.x + 10, y: LAYOUT.led4.y + 46 },
};


class CircuitVisualizer {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.svg = null;
    this.components = {};
    this.wires = [];
    this.tooltip = null;
    this._sensorState = {};
    this._actuatorState = {};
    this._init();
  }

  _init() {
    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('viewBox', '0 0 1000 500');
    this.svg.setAttribute('class', 'circuit-svg');
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    this.svg.style.width = '100%';
    this.svg.style.height = '100%';

    this.svg.appendChild(createFilterDefs());
    this._addGrid();
    this._buildCircuit();
    this._createTooltip();
    this.container.appendChild(this.svg);
  }

  _addGrid() {
    const defs = this.svg.querySelector('defs') || document.createElementNS(SVG_NS, 'defs');
    const pattern = document.createElementNS(SVG_NS, 'pattern');
    pattern.setAttribute('id', 'grid');
    pattern.setAttribute('width', '20');
    pattern.setAttribute('height', '20');
    pattern.setAttribute('patternUnits', 'userSpaceOnUse');

    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', '10');
    dot.setAttribute('cy', '10');
    dot.setAttribute('r', '0.4');
    dot.setAttribute('fill', 'rgba(255,255,255,0.06)');
    pattern.appendChild(dot);
    defs.appendChild(pattern);
    if (!this.svg.querySelector('defs')) this.svg.appendChild(defs);

    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', 'url(#grid)');
    this.svg.appendChild(bg);
  }

  _buildCircuit() {
    const L = LAYOUT;

    // ── Power rail (top)
    this.svg.appendChild(createPowerRail(30, 30, 940, '3.3V / 5V'));

    // ── Ground rail (bottom)
    this.svg.appendChild(createGroundRail(30, 460, 940));

    // ── Components ──
    const esp = createESP32(L.esp.x, L.esp.y);
    this.svg.appendChild(esp);
    this.components.esp32 = esp;

    const mpu = createMPU6050(L.mpu.x, L.mpu.y);
    this.svg.appendChild(mpu);
    this.components.mpu6050 = mpu;

    const dht = createDHT22(L.dht.x, L.dht.y);
    this.svg.appendChild(dht);
    this.components.dht22 = dht;

    const motorL = createMotorCircuit(L.motorL.x, L.motorL.y, 'Motor L');
    this.svg.appendChild(motorL);
    this.components.motor_left = motorL;

    const motorR = createMotorCircuit(L.motorR.x, L.motorR.y, 'Motor R');
    this.svg.appendChild(motorR);
    this.components.motor_right = motorR;

    const ledColors = ['#00ff88', '#00bfff', '#ff6b35', '#e040fb'];
    const ledLabels = ['LED 1', 'LED 2', 'LED 3', 'LED 4'];
    const ledPositions = [L.led1, L.led2, L.led3, L.led4];
    for (let i = 0; i < 4; i++) {
      const led = createLED(ledPositions[i].x, ledPositions[i].y, ledLabels[i], ledColors[i]);
      this.svg.appendChild(led);
      this.components[`led_${i + 1}`] = led;
    }

    // ── Wires ──
    this._addWires();
    this._attachEvents();

    // Title
    const title = document.createElementNS(SVG_NS, 'text');
    title.setAttribute('x', '500');
    title.setAttribute('y', '18');
    title.setAttribute('font-size', '12');
    title.setAttribute('text-anchor', 'middle');
    title.setAttribute('fill', 'rgba(255,255,255,0.25)');
    title.setAttribute('font-family', 'Inter, sans-serif');
    title.setAttribute('font-weight', '600');
    title.textContent = 'Haptic Compass Belt — Circuit Schematic';
    this.svg.appendChild(title);

    this._addLegend();
  }

  _addWires() {
    // Each wire: from component pin → to ESP32 pin, with correct coordinates
    const wireConfigs = [
      // ── I2C Bus: MPU6050 ↔ ESP32 ──
      {
        from: MPU_PINS.SDA, to: ESP_PINS.GPIO21,
        color: COLOR_REAL, label: 'SDA (GPIO21)', id: 'wire_sda'
      },
      {
        from: MPU_PINS.SCL, to: ESP_PINS.GPIO22,
        color: COLOR_REAL, label: 'SCL (GPIO22)', id: 'wire_scl'
      },
      // ── DHT22 DATA → ESP32 GPIO4 ──
      {
        from: DHT_PINS.DATA, to: ESP_PINS.GPIO4,
        color: COLOR_REAL, label: 'DATA (GPIO4)', id: 'wire_dht'
      },
      // ── ESP32 GPIO16 → Motor L (transistor base) ──
      {
        from: ESP_PINS.GPIO16, to: MOTOR_PINS.L_base,
        color: COLOR_MOTOR, label: 'GPIO16', id: 'wire_ml'
      },
      // ── ESP32 GPIO17 → Motor R (transistor base) ──
      {
        from: ESP_PINS.GPIO17, to: MOTOR_PINS.R_base,
        color: COLOR_MOTOR, label: 'GPIO17', id: 'wire_mr'
      },
      // ── ESP32 right-side GPIOs → LEDs ──
      {
        from: ESP_PINS.GPIO25, to: LED_PINS.led1,
        color: '#00ff88', label: 'GPIO25', id: 'wire_l1'
      },
      {
        from: ESP_PINS.GPIO26, to: LED_PINS.led2,
        color: '#00bfff', label: 'GPIO26', id: 'wire_l2'
      },
      {
        from: ESP_PINS.GPIO27, to: LED_PINS.led3,
        color: '#ff6b35', label: 'GPIO27', id: 'wire_l3'
      },
      {
        from: ESP_PINS.GPIO14, to: LED_PINS.led4,
        color: '#e040fb', label: 'GPIO14', id: 'wire_l4'
      },
      // ── Power connections ──
      {
        from: MPU_PINS.VCC, to: { x: MPU_PINS.VCC.x, y: 30 },
        color: '#ff3333', label: 'VCC', id: 'wire_mpu_vcc'
      },
      {
        from: MPU_PINS.GND, to: { x: MPU_PINS.GND.x, y: 460 },
        color: '#444', label: '', id: 'wire_mpu_gnd'
      },
      {
        from: DHT_PINS.VCC, to: { x: DHT_PINS.VCC.x, y: 30 },
        color: '#ff3333', label: '', id: 'wire_dht_vcc'
      },
      {
        from: DHT_PINS.GND, to: { x: DHT_PINS.GND.x, y: 460 },
        color: '#444', label: '', id: 'wire_dht_gnd'
      },
    ];

    wireConfigs.forEach(w => {
      const wire = createWire(w.from.x, w.from.y, w.to.x, w.to.y, w.color, w.label);
      wire.setAttribute('data-wire-id', w.id);
      this.svg.appendChild(wire);
      this.wires.push({ ...w, element: wire });
    });
  }

  _addLegend() {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('transform', 'translate(50, 485)');
    const items = [
      { color: COLOR_REAL, label: 'Real / Active' },
      { color: COLOR_SIM, label: 'Simulated' },
      { color: COLOR_FAULT, label: 'Fault' },
      { color: COLOR_MOTOR, label: 'Actuator' },
      { color: COLOR_INACTIVE, label: 'Inactive' },
    ];
    items.forEach((item, i) => {
      const x = i * 160;
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', x + 5);
      circle.setAttribute('cy', 0);
      circle.setAttribute('r', 4);
      circle.setAttribute('fill', item.color);
      g.appendChild(circle);

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', x + 14);
      text.setAttribute('y', 3);
      text.setAttribute('font-size', '8');
      text.setAttribute('fill', 'rgba(255,255,255,0.4)');
      text.setAttribute('font-family', 'Inter, sans-serif');
      text.textContent = item.label;
      g.appendChild(text);
    });
    this.svg.appendChild(g);
  }

  _createTooltip() {
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'circuit-tooltip';
    this.tooltip.style.display = 'none';
    this.container.appendChild(this.tooltip);
  }

  _attachEvents() {
    Object.entries(this.components).forEach(([id, el]) => {
      const hitbox = el.querySelector('.hitbox');
      if (!hitbox) return;
      hitbox.addEventListener('mouseenter', (e) => this._onHover(id, e));
      hitbox.addEventListener('mouseleave', () => this._onLeave());
      hitbox.addEventListener('click', (e) => this._onClick(id, e));
    });
  }

  _onHover(componentId, event) {
    const info = this._getComponentInfo(componentId);
    if (!info) return;
    this.tooltip.innerHTML = info;
    this.tooltip.style.display = 'block';
    const rect = this.container.getBoundingClientRect();
    const x = event.clientX - rect.left + 15;
    const y = event.clientY - rect.top - 10;
    this.tooltip.style.left = `${Math.min(x, rect.width - 300)}px`;
    this.tooltip.style.top = `${Math.min(y, rect.height - 200)}px`;
    const comp = this.components[componentId];
    if (comp) comp.classList.add('highlighted');
  }

  _onLeave() {
    this.tooltip.style.display = 'none';
    Object.values(this.components).forEach(c => c.classList.remove('highlighted'));
  }

  _onClick(componentId, event) {
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent('circuit-select', { detail: { componentId } }));
  }

  _getComponentInfo(componentId) {
    const s = this._sensorState;
    const a = this._actuatorState;

    switch (componentId) {
      case 'esp32':
        return `
          <div class="tooltip-title">ESP32 NodeMCU-32S</div>
          <table class="tooltip-table">
            <tr><td>SDA</td><td>GPIO21 → MPU6050</td></tr>
            <tr><td>SCL</td><td>GPIO22 → MPU6050</td></tr>
            <tr><td>DHT</td><td>GPIO4 → DHT22</td></tr>
            <tr><td>Motor L</td><td>GPIO16 → 2N2222</td></tr>
            <tr><td>Motor R</td><td>GPIO17 → 2N2222</td></tr>
            <tr><td>LEDs</td><td>GPIO25,26,27,14</td></tr>
          </table>
          <div class="tooltip-val">WiFi: Connected</div>`;

      case 'mpu6050':
        const pitch = s.imu_pitch?.value?.toFixed(1) || '—';
        const roll = s.imu_roll?.value?.toFixed(1) || '—';
        const mode = s.imu_pitch?.mode || '—';
        return `
          <div class="tooltip-title">MPU6050 — 6-Axis IMU</div>
          <div class="tooltip-mode ${mode.toLowerCase()}">Mode: ${mode}</div>
          <table class="tooltip-table">
            <tr><td>Pitch</td><td>${pitch}°</td></tr>
            <tr><td>Roll</td><td>${roll}°</td></tr>
            <tr><td>Accel X</td><td>${s.imu_accel_x?.value?.toFixed(2) || '—'} g</td></tr>
            <tr><td>Accel Z</td><td>${s.imu_accel_z?.value?.toFixed(2) || '—'} g</td></tr>
          </table>
          <div class="tooltip-pin">I2C: SDA→GPIO21, SCL→GPIO22</div>`;

      case 'dht22':
        const temp = s.temperature?.value?.toFixed(1) || '—';
        const hum = s.humidity?.value?.toFixed(1) || '—';
        const dhtMode = s.temperature?.mode || '—';
        return `
          <div class="tooltip-title">DHT22 — Temp/Humidity</div>
          <div class="tooltip-mode ${dhtMode.toLowerCase()}">Mode: ${dhtMode}</div>
          <table class="tooltip-table">
            <tr><td>Temperature</td><td>${temp}°C</td></tr>
            <tr><td>Humidity</td><td>${hum}%</td></tr>
          </table>
          <div class="tooltip-pin">DATA→GPIO4, Pull-up: 4.7kΩ</div>`;

      case 'motor_left':
      case 'motor_right':
        const side = componentId === 'motor_left' ? 'left' : 'right';
        const motor = a?.[`motor_${side}`];
        return `
          <div class="tooltip-title">${side === 'left' ? 'Motor L' : 'Motor R'} — Coin Vibration</div>
          <table class="tooltip-table">
            <tr><td>Active</td><td>${motor?.active ? '✓ ON' : '✗ OFF'}</td></tr>
            <tr><td>PWM</td><td>${motor?.pwm || 0}/255</td></tr>
            <tr><td>GPIO</td><td>GPIO${side === 'left' ? '16' : '17'}</td></tr>
          </table>
          <div class="tooltip-pin">Driver: 2N2222 NPN + 1N4001 flyback</div>`;

      default:
        if (componentId.startsWith('led_')) {
          const idx = parseInt(componentId.split('_')[1]) - 1;
          const ledState = a?.leds?.[idx];
          const gpios = [25, 26, 27, 14];
          return `
            <div class="tooltip-title">LED ${idx + 1}</div>
            <table class="tooltip-table">
              <tr><td>State</td><td>${ledState ? '● ON' : '○ OFF'}</td></tr>
              <tr><td>GPIO</td><td>GPIO${gpios[idx]}</td></tr>
              <tr><td>Resistor</td><td>220Ω</td></tr>
            </table>`;
        }
        return null;
    }
  }

  // ─── Real-time Update ───
  update(state) {
    if (!state) return;
    this._sensorState = state.sensors || {};
    this._actuatorState = state.actuators || {};
    this._updateMPU();
    this._updateDHT();
    this._updateMotors();
    this._updateLEDs();
    this._updateWires();
  }

  _updateMPU() {
    const mpu = this.components.mpu6050;
    if (!mpu) return;
    const pitch = this._sensorState.imu_pitch;
    const roll = this._sensorState.imu_roll;
    if (!pitch || !roll) return;

    const valText = mpu.querySelector('.mpu-value');
    if (valText) valText.textContent = `P:${(pitch.value || 0).toFixed(1)}° R:${(roll.value || 0).toFixed(1)}°`;

    const tiltDot = mpu.querySelector('.tilt-dot');
    if (tiltDot) {
      tiltDot.setAttribute('cx', Math.max(-6, Math.min(6, (roll.value || 0) / 15 * 6)));
      tiltDot.setAttribute('cy', Math.max(-6, Math.min(6, (pitch.value || 0) / 15 * 6)));
    }

    const body = mpu.querySelector('rect');
    if (body) {
      body.setAttribute('stroke', pitch.fault ? COLOR_FAULT : pitch.mode === 'REAL' ? COLOR_REAL : COLOR_SIM);
    }
  }

  _updateDHT() {
    const dht = this.components.dht22;
    if (!dht) return;
    const temp = this._sensorState.temperature;
    const hum = this._sensorState.humidity;

    const valText = dht.querySelector('.dht-value');
    if (valText && temp && hum) valText.textContent = `${(temp.value || 0).toFixed(1)}°C ${(hum.value || 0).toFixed(0)}%`;

    const body = dht.querySelector('rect');
    if (body && temp) {
      body.setAttribute('stroke', temp.fault ? COLOR_FAULT : temp.mode === 'REAL' ? COLOR_REAL : COLOR_SIM);
    }
  }

  _updateMotors() {
    ['motor_left', 'motor_right'].forEach(id => {
      const comp = this.components[id];
      if (!comp) return;
      const side = id === 'motor_left' ? 'left' : 'right';
      const motor = this._actuatorState?.[`motor_${side}`];
      if (!motor) return;

      const body = comp.querySelector('.motor-body');
      const vibRing = comp.querySelector('.vib-ring');

      if (motor.active && motor.pwm > 0) {
        body?.setAttribute('stroke', COLOR_MOTOR);
        body?.setAttribute('stroke-width', '3');
        if (vibRing) {
          vibRing.setAttribute('opacity', '0.5');
          vibRing.style.animation = `motor-pulse ${1.5 - (motor.pwm / 255)}s ease-in-out infinite`;
        }
      } else {
        body?.setAttribute('stroke', COLOR_INACTIVE);
        body?.setAttribute('stroke-width', '2');
        if (vibRing) {
          vibRing.setAttribute('opacity', '0');
          vibRing.style.animation = 'none';
        }
      }
    });
  }

  _updateLEDs() {
    for (let i = 0; i < 4; i++) {
      const comp = this.components[`led_${i + 1}`];
      if (!comp) continue;
      const state = this._actuatorState?.leds?.[i];
      const glow = comp.querySelector('.led-glow');
      const shape = comp.querySelector('.led-shape');

      if (state) {
        glow?.setAttribute('opacity', '0.6');
        if (shape) shape.setAttribute('fill', shape.getAttribute('stroke'));
      } else {
        glow?.setAttribute('opacity', '0');
        if (shape) shape.setAttribute('fill', 'transparent');
      }
    }
  }

  _updateWires() {
    this.wires.forEach(w => {
      const wireEl = w.element;
      if (!wireEl) return;
      const path = wireEl.querySelector('.wire-path');
      if (!path) return;

      let color = w.color; // default to initial color

      // Dynamic coloring based on sensor state
      if (w.id === 'wire_sda' || w.id === 'wire_scl') {
        const s = this._sensorState.imu_pitch;
        color = s?.fault ? COLOR_FAULT : s?.mode === 'REAL' ? COLOR_REAL : COLOR_SIM;
      } else if (w.id === 'wire_dht') {
        const s = this._sensorState.temperature;
        color = s?.fault ? COLOR_FAULT : s?.mode === 'REAL' ? COLOR_REAL : COLOR_SIM;
      } else if (w.id === 'wire_ml') {
        color = this._actuatorState?.motor_left?.active ? COLOR_MOTOR : COLOR_INACTIVE;
      } else if (w.id === 'wire_mr') {
        color = this._actuatorState?.motor_right?.active ? COLOR_MOTOR : COLOR_INACTIVE;
      } else if (w.id === 'wire_l1' || w.id === 'wire_l2' || w.id === 'wire_l3' || w.id === 'wire_l4') {
        const idx = parseInt(w.id.charAt(w.id.length - 1)) - 1;
        color = this._actuatorState?.leds?.[idx] ? w.color : COLOR_INACTIVE;
      }
      // Power/GND wires keep their static colors

      path.setAttribute('stroke', color);
      const dot = wireEl.querySelector('.flow-dot');
      if (dot) {
        dot.setAttribute('fill', color);
        // Only animate active wires
        const isActive = color !== COLOR_INACTIVE;
        dot.setAttribute('opacity', isActive ? '0.8' : '0');
      }
    });
  }
}

export default CircuitVisualizer;
