// circuit-components.js — SVG Electronic Component Library
// Each component returns SVG group element with labeled pins and interactive areas

export const PIN_MAP = {
  ESP32: {
    GPIO21_SDA: { x: 0, y: 120, side: 'left', label: 'GPIO21 (SDA)' },
    GPIO22_SCL: { x: 0, y: 140, side: 'left', label: 'GPIO22 (SCL)' },
    GPIO4_DHT:  { x: 0, y: 180, side: 'left', label: 'GPIO4 (DHT)' },
    GPIO16_ML:  { x: 200, y: 120, side: 'right', label: 'GPIO16 (Motor L)' },
    GPIO17_MR:  { x: 200, y: 140, side: 'right', label: 'GPIO17 (Motor R)' },
    GPIO25_L1:  { x: 200, y: 180, side: 'right', label: 'GPIO25 (LED1)' },
    GPIO26_L2:  { x: 200, y: 200, side: 'right', label: 'GPIO26 (LED2)' },
    GPIO27_L3:  { x: 200, y: 220, side: 'right', label: 'GPIO27 (LED3)' },
    GPIO14_L4:  { x: 200, y: 240, side: 'right', label: 'GPIO14 (LED4)' },
    VIN:        { x: 0, y: 40, side: 'left', label: 'VIN (5V)' },
    GND1:       { x: 0, y: 60, side: 'left', label: 'GND' },
    V3_3:       { x: 200, y: 40, side: 'right', label: '3.3V' },
    GND2:       { x: 200, y: 60, side: 'right', label: 'GND' },
  },
  MPU6050: {
    VCC: { x: 0, y: 20, side: 'left', label: 'VCC' },
    GND: { x: 0, y: 40, side: 'left', label: 'GND' },
    SCL: { x: 0, y: 60, side: 'left', label: 'SCL' },
    SDA: { x: 0, y: 80, side: 'left', label: 'SDA' },
  },
  DHT22: {
    VCC:  { x: 0, y: 20, side: 'left', label: 'VCC' },
    DATA: { x: 40, y: 0, side: 'top', label: 'DATA' },
    GND:  { x: 80, y: 20, side: 'right', label: 'GND' },
  }
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

function addText(parent, x, y, text, fontSize = 8, anchor = 'middle', fill = '#ccc') {
  const t = svgEl('text', { x, y, 'font-size': fontSize, 'text-anchor': anchor, fill, 'font-family': 'JetBrains Mono, monospace' });
  t.textContent = text;
  parent.appendChild(t);
  return t;
}

// ─── ESP32 Component ───
export function createESP32(x, y) {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'circuit-component esp32', 'data-component': 'esp32' });
  
  // IC body
  const body = svgEl('rect', { x: 30, y: 10, width: 140, height: 270, rx: 6, fill: '#1a1a2e', stroke: '#00ff88', 'stroke-width': 2 });
  g.appendChild(body);
  
  // USB connector
  const usb = svgEl('rect', { x: 70, y: 0, width: 60, height: 15, rx: 3, fill: '#333', stroke: '#666', 'stroke-width': 1 });
  g.appendChild(usb);
  
  // Title
  addText(g, 100, 30, 'ESP32', 12, 'middle', '#00ff88');
  addText(g, 100, 42, 'NodeMCU-32S', 7, 'middle', '#666');
  
  // Pin labels (left side)
  const leftPins = [
    { y: 60, label: '3V3' }, { y: 75, label: 'GND' }, { y: 90, label: 'GPIO15' },
    { y: 105, label: 'GPIO2' }, { y: 120, label: 'GPIO4' }, { y: 135, label: 'GPIO16' },
    { y: 150, label: 'GPIO17' }, { y: 165, label: 'GPIO5' }, { y: 180, label: 'GPIO18' },
    { y: 195, label: 'GPIO19' }, { y: 210, label: 'GPIO21' }, { y: 225, label: 'GPIO22' },
    { y: 240, label: 'GPIO23' }, { y: 255, label: 'GND' }, { y: 270, label: 'VIN' },
  ];
  
  const rightPins = [
    { y: 60, label: 'GND' }, { y: 75, label: 'GPIO13' }, { y: 90, label: 'GPIO12' },
    { y: 105, label: 'GPIO14' }, { y: 120, label: 'GPIO27' }, { y: 135, label: 'GPIO26' },
    { y: 150, label: 'GPIO25' }, { y: 165, label: 'GPIO33' }, { y: 180, label: 'GPIO32' },
    { y: 195, label: 'GPIO35' }, { y: 210, label: 'GPIO34' }, { y: 225, label: 'VN' },
    { y: 240, label: 'VP' }, { y: 255, label: 'EN' }, { y: 270, label: '3V3' },
  ];
  
  leftPins.forEach(p => {
    const pin = svgEl('circle', { cx: 25, cy: p.y, r: 3, fill: '#ffd700', class: 'pin' });
    g.appendChild(pin);
    addText(g, 35, p.y + 3, p.label, 6, 'start', '#999');
    // Pin connection point
    const cp = svgEl('circle', { cx: 15, cy: p.y, r: 2, fill: 'transparent', class: 'pin-connect', 'data-pin': p.label });
    g.appendChild(cp);
  });
  
  rightPins.forEach(p => {
    const pin = svgEl('circle', { cx: 175, cy: p.y, r: 3, fill: '#ffd700', class: 'pin' });
    g.appendChild(pin);
    addText(g, 165, p.y + 3, p.label, 6, 'end', '#999');
    const cp = svgEl('circle', { cx: 185, cy: p.y, r: 2, fill: 'transparent', class: 'pin-connect', 'data-pin': p.label });
    g.appendChild(cp);
  });
  
  // Hitbox for interaction
  const hitbox = svgEl('rect', { x: 25, y: 5, width: 160, height: 275, fill: 'transparent', class: 'hitbox', cursor: 'pointer' });
  g.appendChild(hitbox);
  
  return g;
}

// ─── MPU6050 Component ───
export function createMPU6050(x, y) {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'circuit-component mpu6050', 'data-component': 'mpu6050' });
  
  const body = svgEl('rect', { x: 10, y: 10, width: 90, height: 70, rx: 4, fill: '#1a1a2e', stroke: '#00bfff', 'stroke-width': 2 });
  g.appendChild(body);
  
  // IC dot
  const dot = svgEl('circle', { cx: 20, cy: 20, r: 3, fill: '#00bfff' });
  g.appendChild(dot);
  
  addText(g, 55, 35, 'MPU6050', 9, 'middle', '#00bfff');
  addText(g, 55, 48, '6-Axis IMU', 6, 'middle', '#666');
  
  // Value display area
  const valText = svgEl('text', { x: 55, y: 65, 'font-size': 7, 'text-anchor': 'middle', fill: '#0f0', class: 'mpu-value', 'font-family': 'JetBrains Mono, monospace' });
  valText.textContent = 'P:0° R:0°';
  g.appendChild(valText);
  
  // Pins
  const pins = [
    { x: 0, y: 25, label: 'VCC' },
    { x: 0, y: 40, label: 'GND' },
    { x: 0, y: 55, label: 'SCL' },
    { x: 0, y: 70, label: 'SDA' },
  ];
  
  pins.forEach(p => {
    const pin = svgEl('circle', { cx: p.x + 5, cy: p.y, r: 3, fill: '#ffd700', class: 'pin' });
    g.appendChild(pin);
    addText(g, p.x + 15, p.y + 3, p.label, 6, 'start', '#999');
  });
  
  // Tilt indicator
  const tiltG = svgEl('g', { class: 'tilt-indicator', transform: 'translate(75, 55)' });
  const tiltCircle = svgEl('circle', { cx: 0, cy: 0, r: 8, fill: 'none', stroke: '#00bfff', 'stroke-width': 0.5, 'stroke-dasharray': '2,2' });
  tiltG.appendChild(tiltCircle);
  const tiltDot = svgEl('circle', { cx: 0, cy: 0, r: 2, fill: '#00bfff', class: 'tilt-dot' });
  tiltG.appendChild(tiltDot);
  g.appendChild(tiltG);
  
  const hitbox = svgEl('rect', { x: 0, y: 5, width: 110, height: 80, fill: 'transparent', class: 'hitbox', cursor: 'pointer' });
  g.appendChild(hitbox);
  
  return g;
}

// ─── DHT22 Component ───
export function createDHT22(x, y) {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'circuit-component dht22', 'data-component': 'dht22' });
  
  const body = svgEl('rect', { x: 10, y: 5, width: 60, height: 50, rx: 4, fill: '#1a1a2e', stroke: '#ff6b35', 'stroke-width': 2 });
  g.appendChild(body);
  
  addText(g, 40, 25, 'DHT22', 9, 'middle', '#ff6b35');
  
  // Value display
  const valText = svgEl('text', { x: 40, y: 42, 'font-size': 7, 'text-anchor': 'middle', fill: '#0f0', class: 'dht-value', 'font-family': 'JetBrains Mono, monospace' });
  valText.textContent = '28°C 60%';
  g.appendChild(valText);
  
  // Pins
  const pins = [
    { x: 15, y: 60, label: 'VCC' },
    { x: 40, y: 60, label: 'DATA' },
    { x: 65, y: 60, label: 'GND' },
  ];
  
  pins.forEach(p => {
    const pin = svgEl('circle', { cx: p.x, cy: p.y, r: 3, fill: '#ffd700', class: 'pin' });
    g.appendChild(pin);
    addText(g, p.x, p.y + 12, p.label, 5, 'middle', '#999');
  });
  
  // Pull-up resistor (between VCC and DATA)
  const resistor = svgEl('path', {
    d: 'M 20,60 L 20,75 L 23,77 L 17,81 L 23,85 L 17,89 L 23,93 L 20,95 L 20,100',
    fill: 'none', stroke: '#aaa', 'stroke-width': 1.5, class: 'resistor'
  });
  g.appendChild(resistor);
  addText(g, 30, 88, '4.7kΩ', 5, 'start', '#888');
  
  const hitbox = svgEl('rect', { x: 5, y: 0, width: 70, height: 65, fill: 'transparent', class: 'hitbox', cursor: 'pointer' });
  g.appendChild(hitbox);
  
  return g;
}

// ─── Motor with Transistor + Flyback Diode ───
export function createMotorCircuit(x, y, label = 'Motor L') {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'circuit-component motor', 'data-component': label.toLowerCase().replace(' ', '_') });
  
  // Motor
  const motorBody = svgEl('circle', { cx: 40, cy: 20, r: 18, fill: '#1a1a2e', stroke: '#e040fb', 'stroke-width': 2, class: 'motor-body' });
  g.appendChild(motorBody);
  addText(g, 40, 23, 'M', 12, 'middle', '#e040fb');
  addText(g, 40, 50, label, 7, 'middle', '#999');
  
  // Vibration animation circle (hidden by default)
  const vibRing = svgEl('circle', { cx: 40, cy: 20, r: 22, fill: 'none', stroke: '#e040fb', 'stroke-width': 1, opacity: 0, class: 'vib-ring' });
  g.appendChild(vibRing);
  
  // 2N2222 Transistor
  const transistor = svgEl('g', { transform: 'translate(30, 65)' });
  const tBody = svgEl('circle', { cx: 10, cy: 10, r: 8, fill: '#222', stroke: '#aaa', 'stroke-width': 1 });
  transistor.appendChild(tBody);
  addText(transistor, 10, 13, 'T', 7, 'middle', '#aaa');
  addText(transistor, 10, 30, '2N2222', 5, 'middle', '#666');
  g.appendChild(transistor);
  
  // Flyback diode
  const diode = svgEl('g', { transform: 'translate(65, 10)' });
  const dPath = svgEl('path', { d: 'M 0,0 L 0,20 M -6,0 L 0,8 L 6,0 Z', fill: '#aaa', stroke: '#aaa', 'stroke-width': 1 });
  diode.appendChild(dPath);
  addText(diode, 12, 12, '1N4001', 4, 'start', '#666');
  g.appendChild(diode);
  
  // Wires connecting components
  const wires = svgEl('path', {
    d: `M 40,38 L 40,65 M 30,75 L 15,75 L 15,45 M 50,75 L 50,95`,
    fill: 'none', stroke: '#555', 'stroke-width': 1, class: 'internal-wire'
  });
  g.appendChild(wires);
  
  const hitbox = svgEl('rect', { x: 0, y: 0, width: 80, height: 100, fill: 'transparent', class: 'hitbox', cursor: 'pointer' });
  g.appendChild(hitbox);
  
  return g;
}

// ─── LED with Resistor ───
export function createLED(x, y, label = 'LED 1', color = '#00ff88') {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'circuit-component led', 'data-component': `led_${label.split(' ')[1]}` });
  
  // LED body (triangle + bar)
  const ledShape = svgEl('path', { d: 'M 10,0 L 20,15 L 0,15 Z', fill: 'transparent', stroke: color, 'stroke-width': 1.5, class: 'led-shape' });
  g.appendChild(ledShape);
  const bar = svgEl('line', { x1: 0, y1: 17, x2: 20, y2: 17, stroke: color, 'stroke-width': 2 });
  g.appendChild(bar);
  
  // Glow effect (hidden by default)
  const glow = svgEl('circle', { cx: 10, cy: 10, r: 12, fill: color, opacity: 0, class: 'led-glow', filter: 'url(#glow)' });
  g.appendChild(glow);
  
  // Resistor
  const resistor = svgEl('path', {
    d: 'M 10,20 L 10,25 L 13,27 L 7,31 L 13,35 L 7,39 L 10,41 L 10,46',
    fill: 'none', stroke: '#aaa', 'stroke-width': 1.5
  });
  g.appendChild(resistor);
  addText(g, 20, 35, '220Ω', 5, 'start', '#888');
  
  addText(g, 10, 58, label, 6, 'middle', '#999');
  
  const hitbox = svgEl('rect', { x: -5, y: -5, width: 30, height: 65, fill: 'transparent', class: 'hitbox', cursor: 'pointer' });
  g.appendChild(hitbox);
  
  return g;
}

// ─── Wire/Connection Path ───
export function createWire(x1, y1, x2, y2, color = '#00ff88', label = '') {
  const g = svgEl('g', { class: 'wire' });
  
  // Manhattan routing (right-angle paths)
  const midX = (x1 + x2) / 2;
  const path = svgEl('path', {
    d: `M ${x1},${y1} L ${midX},${y1} L ${midX},${y2} L ${x2},${y2}`,
    fill: 'none',
    stroke: color,
    'stroke-width': 1.5,
    class: 'wire-path',
    'stroke-dasharray': 'none'
  });
  g.appendChild(path);
  
  // Animated flow dots
  const flowDot = svgEl('circle', { r: 2, fill: color, class: 'flow-dot', opacity: 0.7 });
  const animMotion = svgEl('animateMotion', {
    dur: '2s',
    repeatCount: 'indefinite',
    path: `M ${x1},${y1} L ${midX},${y1} L ${midX},${y2} L ${x2},${y2}`
  });
  flowDot.appendChild(animMotion);
  g.appendChild(flowDot);
  
  if (label) {
    addText(g, midX, Math.min(y1, y2) - 5, label, 5, 'middle', '#666');
  }
  
  return g;
}

// ─── Power Rail ───
export function createPowerRail(x, y, width, label = '5V') {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'power-rail' });
  const line = svgEl('line', { x1: 0, y1: 0, x2: width, y2: 0, stroke: '#ff3333', 'stroke-width': 2, 'stroke-dasharray': '5,3' });
  g.appendChild(line);
  addText(g, width / 2, -5, label, 7, 'middle', '#ff3333');
  return g;
}

// ─── Ground Rail ───
export function createGroundRail(x, y, width) {
  const g = svgEl('g', { transform: `translate(${x},${y})`, class: 'ground-rail' });
  const line = svgEl('line', { x1: 0, y1: 0, x2: width, y2: 0, stroke: '#444', 'stroke-width': 2 });
  g.appendChild(line);
  // Ground symbol
  for (let i = 0; i < 3; i++) {
    const w = 14 - i * 4;
    const gLine = svgEl('line', { x1: width / 2 - w / 2, y1: 5 + i * 4, x2: width / 2 + w / 2, y2: 5 + i * 4, stroke: '#444', 'stroke-width': 1.5 });
    g.appendChild(gLine);
  }
  addText(g, width / 2, 25, 'GND', 7, 'middle', '#666');
  return g;
}

// SVG filter definitions (glow, etc.)
export function createFilterDefs() {
  const defs = svgEl('defs');
  
  // Glow filter for LEDs
  const glow = svgEl('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' });
  const blur = svgEl('feGaussianBlur', { stdDeviation: '4', result: 'coloredBlur' });
  glow.appendChild(blur);
  const merge = svgEl('feMerge');
  const mn1 = svgEl('feMergeNode', { in: 'coloredBlur' });
  const mn2 = svgEl('feMergeNode', { in: 'SourceGraphic' });
  merge.appendChild(mn1);
  merge.appendChild(mn2);
  glow.appendChild(merge);
  defs.appendChild(glow);
  
  // Pulse animation for active wires
  const pulse = svgEl('filter', { id: 'wire-pulse' });
  const pulseBlur = svgEl('feGaussianBlur', { stdDeviation: '2', result: 'blur' });
  pulse.appendChild(pulseBlur);
  const pMerge = svgEl('feMerge');
  pMerge.appendChild(svgEl('feMergeNode', { in: 'blur' }));
  pMerge.appendChild(svgEl('feMergeNode', { in: 'SourceGraphic' }));
  pulse.appendChild(pMerge);
  defs.appendChild(pulse);
  
  return defs;
}
