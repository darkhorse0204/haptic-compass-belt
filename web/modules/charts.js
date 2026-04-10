// charts.js — Live Streaming Charts using Chart.js
// Rolling 60-second window for health/environment metrics

import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

const CHART_WINDOW = 60; // seconds of data to show
const CHART_COLORS = {
  real: '#00ff88',
  simulated: '#ffcc00',
  fault: '#ff3344',
  grid: '#1a1a2e',
  text: '#999'
};

class LiveCharts {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.charts = {};
    this._build();
  }

  _build() {
    const chartConfigs = [
      { id: 'chart-bpm', label: 'Heart Rate (BPM)', sensor: 'bpm', color: '#ff4757', min: 40, max: 180, icon: '❤️' },
      { id: 'chart-spo2', label: 'SpO2 (%)', sensor: 'spo2', color: '#3742fa', min: 85, max: 100, icon: '🫁' },
      { id: 'chart-temp', label: 'Body Temp (°C)', sensor: 'body_temp', color: '#ff6b35', min: 35, max: 40, icon: '🌡️' },
      { id: 'chart-gsr', label: 'GSR Stress (µS)', sensor: 'gsr', color: '#e040fb', min: 0, max: 10, icon: '⚡' },
      { id: 'chart-battery', label: 'Battery (%)', sensor: 'battery', color: '#2ed573', min: 0, max: 100, icon: '🔋' },
      { id: 'chart-env', label: 'Ambient (°C)', sensor: 'temperature', color: '#ffa502', min: 15, max: 45, icon: '🌡️' },
    ];

    const grid = document.createElement('div');
    grid.className = 'charts-grid';

    chartConfigs.forEach(cfg => {
      const wrapper = document.createElement('div');
      wrapper.className = 'chart-wrapper';
      wrapper.innerHTML = `
        <div class="chart-header">
          <span class="chart-icon">${cfg.icon}</span>
          <span class="chart-label">${cfg.label}</span>
          <span class="chart-current" id="current-${cfg.sensor}">—</span>
        </div>
        <canvas id="${cfg.id}"></canvas>
      `;
      grid.appendChild(wrapper);

      // Initialize Chart.js instance after DOM attachment
      setTimeout(() => {
        const canvas = document.getElementById(cfg.id);
        if (!canvas) return;
        
        this.charts[cfg.sensor] = new Chart(canvas.getContext('2d'), {
          type: 'line',
          data: {
            labels: [],
            datasets: [{
              data: [],
              borderColor: cfg.color,
              backgroundColor: cfg.color + '15',
              borderWidth: 2,
              pointRadius: 0,
              fill: true,
              tension: 0.4
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 0 },
            scales: {
              x: {
                display: false,
              },
              y: {
                min: cfg.min,
                max: cfg.max,
                grid: { color: CHART_COLORS.grid },
                ticks: { 
                  color: CHART_COLORS.text, 
                  font: { size: 9, family: 'JetBrains Mono' },
                  maxTicksLimit: 4
                }
              }
            },
            plugins: {
              legend: { display: false }
            },
            interaction: {
              intersect: false,
              mode: 'index'
            }
          }
        });
      }, 100);
    });

    this.container.appendChild(grid);
  }

  // Update charts with new simulation state
  update(state) {
    if (!state || !state.sensors) return;

    for (const [sensorId, chart] of Object.entries(this.charts)) {
      const sensor = state.sensors[sensorId];
      if (!sensor || isNaN(sensor.value)) continue;

      const data = chart.data;
      const now = new Date();
      const label = `${now.getMinutes()}:${now.getSeconds().toString().padStart(2, '0')}`;

      data.labels.push(label);
      data.datasets[0].data.push(sensor.value);

      // Trim to window
      if (data.labels.length > CHART_WINDOW) {
        data.labels.shift();
        data.datasets[0].data.shift();
      }

      // Color by source
      const color = sensor.fault ? CHART_COLORS.fault :
                    sensor.source === 'real' ? CHART_COLORS.real :
                    data.datasets[0].borderColor;
      data.datasets[0].borderColor = color;
      data.datasets[0].backgroundColor = color + '15';

      chart.update('none');

      // Update current value display
      const currentEl = document.getElementById(`current-${sensorId}`);
      if (currentEl) {
        const formatted = sensorId === 'battery' ? Math.round(sensor.value) :
                         sensorId === 'bpm' ? Math.round(sensor.value) :
                         sensorId === 'spo2' ? Math.round(sensor.value) :
                         sensor.value.toFixed(1);
        currentEl.textContent = formatted;
        currentEl.style.color = color;
      }
    }
  }
}

export default LiveCharts;
