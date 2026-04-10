// sensor-panel.js — Sensor Control Panel UI
// REAL / MANUAL / RANDOM toggle per sensor with live values

import engine from './simulation-engine.js';

class SensorPanel {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.cards = {};
    this._build();
    
    // Listen for circuit component selections
    window.addEventListener('circuit-select', (e) => {
      this._scrollToComponent(e.detail.componentId);
    });
  }

  _build() {
    // Header with bulk controls
    const header = document.createElement('div');
    header.className = 'sensor-panel-header';
    header.innerHTML = `
      <h3>Sensor Control</h3>
      <div class="bulk-controls">
        <button id="btn-all-random" class="btn-sm btn-yellow" title="Set all to RANDOM">All Random</button>
        <button id="btn-all-manual" class="btn-sm btn-blue" title="Set all to MANUAL">All Manual</button>
        <button id="btn-reset-faults" class="btn-sm btn-red" title="Clear all faults">Reset Faults</button>
      </div>
    `;
    this.container.appendChild(header);

    header.querySelector('#btn-all-random').addEventListener('click', () => {
      engine.setAllModes('RANDOM');
      this.update(engine.getState());
    });
    header.querySelector('#btn-all-manual').addEventListener('click', () => {
      engine.setAllModes('MANUAL');
      this.update(engine.getState());
    });
    header.querySelector('#btn-reset-faults').addEventListener('click', () => {
      engine.resetFaults();
      this.update(engine.getState());
    });

    // Sensor cards grouped by category
    const categories = engine.getSensorsByCategory();
    const catLabels = {
      imu: '🔄 IMU (MPU6050)',
      environment: '🌡️ Environment (DHT22)',
      health: '❤️ Health (Simulated)',
      location: '📍 GPS (Simulated)',
      power: '🔋 Power (Simulated)'
    };

    for (const [cat, sensorIds] of Object.entries(categories)) {
      const section = document.createElement('div');
      section.className = 'sensor-section';
      section.setAttribute('data-category', cat);
      
      const catHeader = document.createElement('div');
      catHeader.className = 'sensor-category-header';
      catHeader.innerHTML = `<span>${catLabels[cat] || cat}</span>`;
      catHeader.addEventListener('click', () => {
        section.classList.toggle('collapsed');
      });
      section.appendChild(catHeader);

      const cardList = document.createElement('div');
      cardList.className = 'sensor-card-list';

      for (const sensorId of sensorIds) {
        const sensor = engine.getSensor(sensorId);
        if (!sensor) continue;
        const card = this._createSensorCard(sensor);
        cardList.appendChild(card);
        this.cards[sensorId] = card;
      }
      
      section.appendChild(cardList);
      this.container.appendChild(section);
    }
  }

  _createSensorCard(sensor) {
    const card = document.createElement('div');
    card.className = 'sensor-card';
    card.setAttribute('data-sensor-id', sensor.id);
    
    const isReal = sensor.isRealHardware;
    
    card.innerHTML = `
      <div class="sensor-card-top">
        <div class="sensor-label">${sensor.label}</div>
        <div class="sensor-value" id="val-${sensor.id}">
          <span class="value-num">${this._formatValue(sensor)}</span>
          <span class="value-unit">${sensor.unit}</span>
        </div>
      </div>
      <div class="sensor-card-mid">
        <div class="mode-selector" id="mode-${sensor.id}">
          <button class="mode-btn ${sensor.mode === 'REAL' ? 'active' : ''} mode-real" 
                  data-mode="REAL" ${!isReal ? 'title="No real hardware"' : ''}>
            REAL
          </button>
          <button class="mode-btn ${sensor.mode === 'MANUAL' ? 'active' : ''} mode-manual" data-mode="MANUAL">
            MAN
          </button>
          <button class="mode-btn ${sensor.mode === 'RANDOM' ? 'active' : ''} mode-random" data-mode="RANDOM">
            RNG
          </button>
        </div>
        <div class="source-badge" id="src-${sensor.id}">${sensor.source}</div>
      </div>
      <div class="sensor-card-bottom">
        <div class="manual-input" id="input-${sensor.id}" style="display: ${sensor.mode === 'MANUAL' ? 'flex' : 'none'}">
          <input type="range" 
                 min="${sensor.range[0]}" max="${sensor.range[1]}" 
                 step="${(sensor.range[1] - sensor.range[0]) / 1000}"
                 value="${sensor.value}"
                 class="sensor-slider"
                 id="slider-${sensor.id}">
          <input type="number" 
                 min="${sensor.range[0]}" max="${sensor.range[1]}"
                 step="0.01"
                 value="${sensor.value}"
                 class="sensor-number"
                 id="num-${sensor.id}">
        </div>
        <div class="fault-toggle">
          <label class="fault-label">
            <input type="checkbox" id="fault-${sensor.id}" ${sensor.fault ? 'checked' : ''}>
            <span class="fault-text">⚡ Fault</span>
          </label>
        </div>
      </div>
      <div class="sensor-sparkline" id="spark-${sensor.id}"></div>
    `;

    // Mode button events
    card.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        engine.setSensorMode(sensor.id, mode);
        
        // Update UI
        card.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const manualInput = card.querySelector(`#input-${sensor.id}`);
        if (manualInput) {
          manualInput.style.display = mode === 'MANUAL' ? 'flex' : 'none';
        }
      });
    });

    // Slider/number input events
    const slider = card.querySelector(`#slider-${sensor.id}`);
    const numInput = card.querySelector(`#num-${sensor.id}`);
    
    if (slider) {
      slider.addEventListener('input', (e) => {
        engine.setManualValue(sensor.id, e.target.value);
        if (numInput) numInput.value = e.target.value;
      });
    }
    if (numInput) {
      numInput.addEventListener('change', (e) => {
        engine.setManualValue(sensor.id, e.target.value);
        if (slider) slider.value = e.target.value;
      });
    }

    // Fault injection toggle
    const faultCheck = card.querySelector(`#fault-${sensor.id}`);
    if (faultCheck) {
      faultCheck.addEventListener('change', (e) => {
        engine.setFault(sensor.id, e.target.checked);
      });
    }

    return card;
  }

  _formatValue(sensor) {
    if (sensor.fault || isNaN(sensor.value)) return '—';
    if (sensor.id === 'gps_lat' || sensor.id === 'gps_lng') return sensor.value.toFixed(6);
    if (sensor.unit === '%' || sensor.unit === 'bpm') return Math.round(sensor.value);
    return sensor.value.toFixed(1);
  }

  _scrollToComponent(componentId) {
    // Map circuit component IDs to sensor categories
    const catMap = {
      esp32: null,
      mpu6050: 'imu',
      dht22: 'environment',
      motor_left: null,
      motor_right: null,
    };
    const cat = catMap[componentId];
    if (cat) {
      const section = this.container.querySelector(`[data-category="${cat}"]`);
      if (section) {
        section.classList.remove('collapsed');
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  // Update all sensor displays from state
  update(state) {
    if (!state || !state.sensors) return;
    
    for (const [id, sensor] of Object.entries(state.sensors)) {
      const card = this.cards[id];
      if (!card) continue;
      
      // Update value display
      const valEl = card.querySelector('.value-num');
      if (valEl) valEl.textContent = this._formatValue(sensor);
      
      // Update source badge
      const srcEl = card.querySelector(`#src-${id}`);
      if (srcEl) {
        srcEl.textContent = sensor.source;
        srcEl.className = `source-badge source-${sensor.source}`;
      }
      
      // Update card border color based on state
      if (sensor.fault) {
        card.classList.add('fault');
        card.classList.remove('real', 'simulated');
      } else if (sensor.source === 'real') {
        card.classList.add('real');
        card.classList.remove('fault', 'simulated');
      } else {
        card.classList.add('simulated');
        card.classList.remove('fault', 'real');
      }
      
      // Update sparkline
      this._drawSparkline(id, sensor.history);
      
      // Sync slider if in RANDOM mode
      if (sensor.mode === 'RANDOM' || sensor.mode === 'REAL') {
        const slider = card.querySelector(`#slider-${id}`);
        const numInput = card.querySelector(`#num-${id}`);
        if (slider) slider.value = sensor.value;
        if (numInput) numInput.value = this._formatValue(sensor);
      }
    }
  }

  _drawSparkline(sensorId, history) {
    const sparkEl = document.getElementById(`spark-${sensorId}`);
    if (!sparkEl || !history || history.length < 2) return;
    
    const w = sparkEl.clientWidth || 150;
    const h = 25;
    
    const values = history.map(h => h.v).filter(v => !isNaN(v));
    if (values.length < 2) return;
    
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    
    const points = values.map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x},${y}`;
    }).join(' ');
    
    sparkEl.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
    </svg>`;
  }
}

export default SensorPanel;
