// main.js — Dashboard Orchestrator
// Initializes all modules, manages render loop, and coordinates state

import { initFirebase, subscribeTelemetry, subscribeCommands } from './modules/firebase-sync.js';
import engine from './modules/simulation-engine.js';
import CircuitVisualizer from './modules/circuit-visualizer.js';
import SensorPanel from './modules/sensor-panel.js';
import LiveCharts from './modules/charts.js';
import MapView from './modules/map-view.js';
import ControlPanel from './modules/control-panel.js';

// ─── Module Instances ───
let circuit, sensorPanel, charts, mapView, controlPanel;
let frameId = null;
let lastUpdateTime = 0;
const UI_UPDATE_INTERVAL = 1000; // ms between UI refreshes (1Hz data, smooth visuals)

// ─── Initialization ───
function init() {
  console.log('[Main] Initializing Haptic Belt Dashboard...');
  
  // 1. Initialize Firebase
  const firebaseOk = initFirebase();
  updatePill('pill-firebase', firebaseOk ? 'connected' : 'error');
  
  // 2. Initialize UI modules
  circuit = new CircuitVisualizer('circuit-canvas');
  sensorPanel = new SensorPanel('sensor-panel-container');
  charts = new LiveCharts('charts-container');
  mapView = new MapView('map-container');
  controlPanel = new ControlPanel('control-container');
  
  // 3. Wire up simulation engine subscriber
  engine.onUpdate((state) => {
    const now = Date.now();
    if (now - lastUpdateTime < UI_UPDATE_INTERVAL) return;
    lastUpdateTime = now;
    
    // Update all UI modules
    circuit.update(state);
    sensorPanel.update(state);
    charts.update(state);
    mapView.update(state);
    controlPanel.update(state);
    
    // Update tick counter
    const tickEl = document.getElementById('tick-counter');
    if (tickEl) tickEl.textContent = `Tick: ${state.tickCount}`;
    
    // Video Demo Overlay Logic for Dashboard Screen Sync
    const cmd = engine.commandData;
    const modeIndicator = document.getElementById('map-mode-indicator');
    const overlay = document.getElementById('dashboard-reached-home');
    if (cmd && cmd.mode) {
        if (modeIndicator) modeIndicator.textContent = 'Mode: ' + (cmd.mode === 'arrived' ? 'REACHED HOME' : cmd.mode.toUpperCase());
        if (cmd.mode === 'guide_home' && cmd.updated_at) {
            if (Date.now() - cmd.updated_at >= 25000) {
                if (overlay) overlay.style.display = 'flex';
                if (modeIndicator) modeIndicator.textContent = 'Mode: REACHED HOME';
            } else {
                if (overlay) overlay.style.display = 'none';
            }
        } else {
            if (overlay) overlay.style.display = 'none';
        }
    }
  });
  
  // 4. Firebase command listener
  subscribeCommands((cmd) => {
    console.log('[Main] Command received:', cmd);
    // Commands from mobile app will be reflected here
  });
  
  // 5. Destination change listener
  window.addEventListener('destination-change', (e) => {
    if (mapView && e.detail) {
      mapView.setDestination(e.detail.lat, e.detail.lng);
    }
  });
  
  // 6. Top bar controls
  setupTopBarControls();
  
  // 7. Footer time
  updateFooterTime();
  setInterval(updateFooterTime, 1000);
  
  // 8. Canvas resize handler for fallback map
  window.addEventListener('resize', () => {
    const canvas = document.getElementById('fallback-map-canvas');
    if (canvas) {
      const container = canvas.parentElement;
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    }
  });
  
  console.log('[Main] Dashboard ready');
  updatePill('pill-sim', 'ready');
}

function setupTopBarControls() {
  const btnStart = document.getElementById('btn-start-sim');
  const btnStop = document.getElementById('btn-stop-sim');
  
  btnStart.addEventListener('click', () => {
    engine.start(1000); // 1Hz simulation tick
    btnStart.disabled = true;
    btnStop.disabled = false;
    updatePill('pill-sim', 'running');
  });
  
  btnStop.addEventListener('click', () => {
    engine.stop();
    btnStart.disabled = false;
    btnStop.disabled = true;
    updatePill('pill-sim', 'stopped');
  });
  
  // Circuit zoom controls
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
    const svg = document.querySelector('.circuit-svg');
    if (svg) {
      const vb = svg.getAttribute('viewBox').split(' ').map(Number);
      const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2;
      const nw = vb[2] * 0.8, nh = vb[3] * 0.8;
      svg.setAttribute('viewBox', `${cx - nw / 2} ${cy - nh / 2} ${nw} ${nh}`);
    }
  });
  
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
    const svg = document.querySelector('.circuit-svg');
    if (svg) {
      const vb = svg.getAttribute('viewBox').split(' ').map(Number);
      const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2;
      const nw = vb[2] * 1.25, nh = vb[3] * 1.25;
      svg.setAttribute('viewBox', `${cx - nw / 2} ${cy - nh / 2} ${nw} ${nh}`);
    }
  });
  
  document.getElementById('btn-zoom-fit')?.addEventListener('click', () => {
    const svg = document.querySelector('.circuit-svg');
    if (svg) svg.setAttribute('viewBox', '0 0 1000 500');
  });
}

function updatePill(id, state) {
  const el = document.getElementById(id);
  if (!el) return;
  
  const states = {
    connected: { text: '●', class: 'pill-green' },
    running:   { text: '●', class: 'pill-green' },
    ready:     { text: '◉', class: 'pill-blue' },
    stopped:   { text: '○', class: 'pill-yellow' },
    error:     { text: '✗', class: 'pill-red' },
  };
  
  const s = states[state] || states.ready;
  const label = el.textContent.replace(/^[●○◉✗]\s*/, '');
  el.textContent = `${s.text} ${label}`;
  el.className = `pill ${s.class}`;
}

function updateFooterTime() {
  const el = document.getElementById('footer-time');
  if (el) el.textContent = new Date().toLocaleString();
}

// ─── Boot ───
document.addEventListener('DOMContentLoaded', init);
