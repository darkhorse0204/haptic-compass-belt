// map-view.js — OLA Maps Integration for Patient Tracking
// Live GPS visualization with patient marker, geofence, trail, and destination

import { SAFE_LOCATION, computeBearing, haversineDistance, getNavigationStatus } from './navigation-engine.js';
import engine from './simulation-engine.js';

class MapView {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.map = null;
    this.olaMaps = null;
    this.markers = {};
    this.trail = [];
    this.maxTrailPoints = 100;
    this.bearingLine = null;
    this.geofenceCircle = null;
    this.geofenceRadius = 500; // meters
    this.destination = { ...SAFE_LOCATION };
    this._currentPos = { lat: SAFE_LOCATION.lat, lng: SAFE_LOCATION.lng };
    this._navInfoEl = null;
    this._init();
  }

  _init() {
    // Create map container
    const mapWrapper = document.createElement('div');
    mapWrapper.className = 'map-wrapper';
    
    const mapDiv = document.createElement('div');
    mapDiv.id = 'ola-map-container';
    mapDiv.style.width = '100%';
    mapDiv.style.height = '100%';
    mapWrapper.appendChild(mapDiv);
    
    // Navigation info overlay
    const navInfo = document.createElement('div');
    navInfo.className = 'nav-info-overlay';
    navInfo.innerHTML = `
      <div class="nav-stat"><span class="nav-label">Distance</span><span class="nav-value" id="nav-distance">—</span></div>
      <div class="nav-stat"><span class="nav-label">Bearing</span><span class="nav-value" id="nav-bearing">—</span></div>
      <div class="nav-stat"><span class="nav-label">Direction</span><span class="nav-value" id="nav-direction">—</span></div>
    `;
    mapWrapper.appendChild(navInfo);
    this._navInfoEl = navInfo;
    
    this.container.appendChild(mapWrapper);
    
    this._initMap();
  }

  _initMap() {
    try {
      // Initialize OLA Maps SDK
      if (typeof OlaMaps === 'undefined') {
        console.warn('[MapView] OLA Maps SDK not loaded, using fallback');
        this._initFallbackMap();
        return;
      }
      
      this.olaMaps = new OlaMaps({
        apiKey: '2p4LQjoRnpfdYxLJhqSk5GzXQTLDhaAn9sVjYzAZ'
      });
      
      this.map = this.olaMaps.init({
        style: 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json',
        container: 'ola-map-container',
        center: [SAFE_LOCATION.lng, SAFE_LOCATION.lat],
        zoom: 15
      });

      this.map.on('load', () => {
        this._addHomeMarker();
        this._addPatientMarker();
        console.log('[MapView] OLA Map loaded');
      });

    } catch (err) {
      console.error('[MapView] OLA Maps init error:', err);
      this._initFallbackMap();
    }
  }

  _initFallbackMap() {
    // Canvas-based fallback map when OLA SDK unavailable
    const mapEl = document.getElementById('ola-map-container');
    mapEl.innerHTML = '';
    
    const canvas = document.createElement('canvas');
    canvas.id = 'fallback-map-canvas';
    canvas.width = mapEl.clientWidth || 400;
    canvas.height = mapEl.clientHeight || 300;
    mapEl.appendChild(canvas);
    
    this._fallbackCanvas = canvas;
    this._drawFallbackMap();
  }

  _drawFallbackMap() {
    const canvas = this._fallbackCanvas;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    
    // Dark background
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);
    
    // Grid
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 0.5;
    for (let x = 0; x < w; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    
    // Map center
    const centerX = w / 2;
    const centerY = h / 2;
    const scale = 50000; // pixels per degree
    
    // Geofence circle
    const geoRadius = this.geofenceRadius / 111000 * scale; // rough m-to-px conversion
    ctx.beginPath();
    ctx.arc(centerX, centerY, geoRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 255, 136, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0, 255, 136, 0.05)';
    ctx.fill();
    
    // Trail
    if (this.trail.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255, 204, 0, 0.4)';
      ctx.lineWidth = 2;
      this.trail.forEach((p, i) => {
        const px = centerX + (p.lng - this.destination.lng) * scale;
        const py = centerY - (p.lat - this.destination.lat) * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    
    // Home marker (destination)
    ctx.beginPath();
    ctx.arc(centerX, centerY, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#00ff88';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Home label
    ctx.fillStyle = '#00ff88';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏠 SJT VIT', centerX, centerY - 15);
    
    // Patient marker
    const patX = centerX + (this._currentPos.lng - this.destination.lng) * scale;
    const patY = centerY - (this._currentPos.lat - this.destination.lat) * scale;
    
    // Bearing line
    ctx.beginPath();
    ctx.moveTo(patX, patY);
    ctx.lineTo(centerX, centerY);
    ctx.strokeStyle = 'rgba(255, 71, 87, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // Patient dot
    ctx.beginPath();
    ctx.arc(patX, patY, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4757';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Pulsing ring
    const pulseRadius = 10 + Math.sin(Date.now() / 300) * 4;
    ctx.beginPath();
    ctx.arc(patX, patY, pulseRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 71, 87, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // Patient label
    ctx.fillStyle = '#ff4757';
    ctx.fillText('📍 Patient', patX, patY - 15);
    
    // Coordinates text
    ctx.fillStyle = '#666';
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Patient: ${this._currentPos.lat.toFixed(6)}, ${this._currentPos.lng.toFixed(6)}`, 10, h - 25);
    ctx.fillText(`Home: ${this.destination.lat.toFixed(6)}, ${this.destination.lng.toFixed(6)}`, 10, h - 10);
    
    // Distance
    const dist = haversineDistance(this._currentPos.lat, this._currentPos.lng, this.destination.lat, this.destination.lng);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#00ff88';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText(`${Math.round(dist)}m`, w - 10, h - 10);
  }

  _addHomeMarker() {
    if (!this.olaMaps || !this.map) return;
    
    try {
      this.markers.home = this.olaMaps.addMarker({
        offset: [0, -15],
        anchor: 'bottom',
        color: '#00ff88'
      })
      .setLngLat([this.destination.lng, this.destination.lat])
      .addTo(this.map);
    } catch (e) {
      console.warn('[MapView] Could not add home marker:', e);
    }
  }

  _addPatientMarker() {
    if (!this.olaMaps || !this.map) return;
    
    try {
      this.markers.patient = this.olaMaps.addMarker({
        offset: [0, -15],
        anchor: 'bottom',
        color: '#ff4757'
      })
      .setLngLat([this._currentPos.lng, this._currentPos.lat])
      .addTo(this.map);
    } catch (e) {
      console.warn('[MapView] Could not add patient marker:', e);
    }
  }

  // Update with new GPS position from simulation
  update(state) {
    if (!state || !state.sensors) return;
    
    const lat = state.sensors.gps_lat?.value;
    const lng = state.sensors.gps_lng?.value;
    
    if (!lat || !lng || isNaN(lat) || isNaN(lng)) return;
    
    this._currentPos = { lat, lng };
    
    // Add to trail
    this.trail.push({ lat, lng, t: Date.now() });
    if (this.trail.length > this.maxTrailPoints) {
      this.trail.shift();
    }
    
    // Update OLA Maps markers
    if (this.markers.patient) {
      try {
        this.markers.patient.setLngLat([lng, lat]);
      } catch (e) { /* ignore */ }
    }
    
    // Update navigation info
    const heading = state.sensors.imu_yaw?.value || 0;
    const navStatus = getNavigationStatus(lat, lng, this.destination.lat, this.destination.lng, heading);
    
    const distEl = document.getElementById('nav-distance');
    const bearEl = document.getElementById('nav-bearing');
    const dirEl = document.getElementById('nav-direction');
    
    if (distEl) distEl.textContent = `${navStatus.distance}m`;
    if (bearEl) bearEl.textContent = `${navStatus.bearing}° ${navStatus.compassDirection}`;
    if (dirEl) {
      if (engine._demoDirection) {
        dirEl.textContent = engine._demoDirection;
        dirEl.style.color = engine._demoDirection === '✅ ARRIVED' ? '#00ff88' : '#ffcc00';
      } else {
        dirEl.textContent = navStatus.atDestination ? '✅ ARRIVED' : navStatus.motors.direction.toUpperCase();
        dirEl.style.color = navStatus.atDestination ? '#00ff88' : '#ffcc00';
      }
    }
    
    // Redraw fallback map
    if (this._fallbackCanvas) {
      this._drawFallbackMap();
    }
  }

  setDestination(lat, lng) {
    this.destination = { lat, lng };
    if (this.markers.home) {
      try {
        this.markers.home.setLngLat([lng, lat]);
      } catch (e) { /* ignore */ }
    }
  }
}

export default MapView;
