// control-panel.js — Device Command & Control Panel
// Mode selection, destination input, alert management, motor/LED status

import { publishCommand } from './firebase-sync.js';
import engine from './simulation-engine.js';
import { SAFE_LOCATION, getNavigationStatus } from './navigation-engine.js';

class ControlPanel {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.currentMode = 'idle';
    this.alertHistory = [];
    this.destination = { ...SAFE_LOCATION };
    this._build();
  }

  _build() {
    this.container.innerHTML = `
      <div class="control-section">
        <h4 class="section-title">⚙️ Device Mode</h4>
        <div class="mode-buttons">
          <button class="control-mode-btn active" data-mode="idle" id="mode-idle">
            <span class="mode-icon">😴</span>
            <span>IDLE</span>
          </button>
          <button class="control-mode-btn" data-mode="guide_home" id="mode-guide">
            <span class="mode-icon">🏠</span>
            <span>GUIDE HOME</span>
          </button>
          <button class="control-mode-btn panic" data-mode="panic" id="mode-panic">
            <span class="mode-icon">🚨</span>
            <span>PANIC</span>
          </button>
        </div>
      </div>

      <div class="control-section">
        <h4 class="section-title">📍 Destination</h4>
        <div class="dest-inputs">
          <div class="dest-row">
            <label>Lat</label>
            <input type="number" id="dest-lat" value="${this.destination.lat}" step="0.0001" class="dest-input">
          </div>
          <div class="dest-row">
            <label>Lng</label>
            <input type="number" id="dest-lng" value="${this.destination.lng}" step="0.0001" class="dest-input">
          </div>
          <button class="btn-sm btn-green" id="btn-set-dest">Set Destination</button>
          <button class="btn-sm btn-blue" id="btn-reset-dest">Reset to SJT</button>
        </div>
      </div>

      <div class="control-section">
        <h4 class="section-title">🔧 Actuator Status</h4>
        <div class="actuator-grid">
          <div class="actuator-card">
            <div class="actuator-label">Motor L</div>
            <div class="actuator-indicator" id="act-motor-l">OFF</div>
            <div class="actuator-bar"><div class="actuator-fill" id="fill-motor-l"></div></div>
          </div>
          <div class="actuator-card">
            <div class="actuator-label">Motor R</div>
            <div class="actuator-indicator" id="act-motor-r">OFF</div>
            <div class="actuator-bar"><div class="actuator-fill" id="fill-motor-r"></div></div>
          </div>
          <div class="actuator-card led-grid">
            <div class="actuator-label">LEDs</div>
            <div class="led-dots">
              <span class="led-dot" id="led-ind-0">●</span>
              <span class="led-dot" id="led-ind-1">●</span>
              <span class="led-dot" id="led-ind-2">●</span>
              <span class="led-dot" id="led-ind-3">●</span>
            </div>
          </div>
        </div>
      </div>

      <div class="control-section">
        <h4 class="section-title">🚨 Alert History</h4>
        <div class="alert-feed" id="alert-feed">
          <div class="alert-empty">No alerts yet</div>
        </div>
      </div>

      <div class="control-section">
        <h4 class="section-title">📊 Navigation</h4>
        <div class="nav-compass" id="nav-compass">
          <div class="compass-ring">
            <div class="compass-needle" id="compass-needle"></div>
            <div class="compass-center">N</div>
          </div>
          <div class="compass-stats">
            <div><span>Bearing:</span> <span id="cp-bearing">—</span></div>
            <div><span>Heading:</span> <span id="cp-heading">—</span></div>
            <div><span>Error:</span> <span id="cp-error">—</span></div>
          </div>
        </div>
      </div>
    `;

    this._attachEvents();
  }

  _attachEvents() {
    // Mode buttons
    this.container.querySelectorAll('.control-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._setMode(btn.dataset.mode);
      });
    });

    // Set destination
    this.container.querySelector('#btn-set-dest').addEventListener('click', () => {
      const lat = parseFloat(document.getElementById('dest-lat').value);
      const lng = parseFloat(document.getElementById('dest-lng').value);
      if (!isNaN(lat) && !isNaN(lng)) {
        this.destination = { lat, lng };
        this._publishState();
        this._addAlert('info', `Destination set to ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        window.dispatchEvent(new CustomEvent('destination-change', { detail: { lat, lng } }));
      }
    });

    // Reset destination
    this.container.querySelector('#btn-reset-dest').addEventListener('click', () => {
      this.destination = { ...SAFE_LOCATION };
      document.getElementById('dest-lat').value = SAFE_LOCATION.lat;
      document.getElementById('dest-lng').value = SAFE_LOCATION.lng;
      this._publishState();
      this._addAlert('info', 'Destination reset to SJT, VIT Vellore');
      window.dispatchEvent(new CustomEvent('destination-change', { detail: SAFE_LOCATION }));
    });
  }

  _setMode(mode) {
    this.currentMode = mode;
    
    // Update button states
    this.container.querySelectorAll('.control-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    // Publish to Firebase
    this._publishState();

    // LED patterns based on mode
    switch (mode) {
      case 'idle':
        engine.setLed(0, false); engine.setLed(1, false);
        engine.setLed(2, false); engine.setLed(3, false);
        engine.setMotor('left', 0); engine.setMotor('right', 0);
        this._addAlert('info', 'Mode: IDLE');
        break;
      case 'guide_home':
        engine.setLed(0, true); engine.setLed(1, true);
        engine.setLed(2, false); engine.setLed(3, false);
        this._addAlert('warning', 'Mode: GUIDE HOME — Navigation active');
        break;
      case 'panic':
        engine.setLed(0, true); engine.setLed(1, true);
        engine.setLed(2, true); engine.setLed(3, true);
        engine.setMotor('left', 255); engine.setMotor('right', 255);
        this._addAlert('critical', '🚨 PANIC MODE ACTIVATED');
        break;
    }
  }

  _publishState() {
    publishCommand({
      mode: this.currentMode,
      destination: this.destination,
      alert_level: this.currentMode === 'panic' ? 'critical' : 'normal',
      led_pattern: this.currentMode,
    });
  }

  _addAlert(level, message) {
    const alert = {
      level,
      message,
      timestamp: new Date().toLocaleTimeString()
    };
    this.alertHistory.unshift(alert);
    if (this.alertHistory.length > 50) this.alertHistory.pop();
    this._renderAlerts();
  }

  _renderAlerts() {
    const feed = document.getElementById('alert-feed');
    if (!feed) return;
    
    if (this.alertHistory.length === 0) {
      feed.innerHTML = '<div class="alert-empty">No alerts yet</div>';
      return;
    }

    feed.innerHTML = this.alertHistory.slice(0, 10).map(a => `
      <div class="alert-item alert-${a.level}">
        <span class="alert-time">${a.timestamp}</span>
        <span class="alert-msg">${a.message}</span>
      </div>
    `).join('');
  }

  // Update actuator displays from state
  update(state) {
    if (!state) return;
    const a = state.actuators;
    if (!a) return;

    // Motor status
    const mlEl = document.getElementById('act-motor-l');
    const mrEl = document.getElementById('act-motor-r');
    const mlFill = document.getElementById('fill-motor-l');
    const mrFill = document.getElementById('fill-motor-r');

    if (mlEl) {
      mlEl.textContent = a.motor_left?.active ? `PWM ${a.motor_left.pwm}` : 'OFF';
      mlEl.style.color = a.motor_left?.active ? '#e040fb' : '#666';
    }
    if (mrEl) {
      mrEl.textContent = a.motor_right?.active ? `PWM ${a.motor_right.pwm}` : 'OFF';
      mrEl.style.color = a.motor_right?.active ? '#e040fb' : '#666';
    }
    if (mlFill) mlFill.style.width = `${(a.motor_left?.pwm || 0) / 255 * 100}%`;
    if (mrFill) mrFill.style.width = `${(a.motor_right?.pwm || 0) / 255 * 100}%`;

    // LED indicators
    const ledColors = ['#00ff88', '#00bfff', '#ff6b35', '#e040fb'];
    for (let i = 0; i < 4; i++) {
      const el = document.getElementById(`led-ind-${i}`);
      if (el) {
        el.style.color = a.leds?.[i] ? ledColors[i] : '#333';
        el.style.textShadow = a.leds?.[i] ? `0 0 10px ${ledColors[i]}` : 'none';
      }
    }

    // Navigation compass update
    if (state.sensors) {
      const lat = state.sensors.gps_lat?.value;
      const lng = state.sensors.gps_lng?.value;
      const heading = state.sensors.imu_yaw?.value || 0;
      
      if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
        const navStatus = getNavigationStatus(lat, lng, this.destination.lat, this.destination.lng, heading);
        
        const bearEl = document.getElementById('cp-bearing');
        const headEl = document.getElementById('cp-heading');
        const errEl = document.getElementById('cp-error');
        const needle = document.getElementById('compass-needle');
        
        if (bearEl) bearEl.textContent = `${navStatus.bearing}° ${navStatus.compassDirection}`;
        if (headEl) headEl.textContent = `${navStatus.heading}°`;
        if (errEl) {
          errEl.textContent = `${navStatus.error}°`;
          errEl.style.color = Math.abs(navStatus.error) < 15 ? '#00ff88' : '#ffcc00';
        }
        if (needle) {
          needle.style.transform = `rotate(${navStatus.bearing}deg)`;
        }

        // Auto-update motors in guide_home mode
        if (this.currentMode === 'guide_home') {
          engine.setMotor('left', navStatus.motors.left);
          engine.setMotor('right', navStatus.motors.right);
        }
      }
    }
  }
}

export default ControlPanel;
