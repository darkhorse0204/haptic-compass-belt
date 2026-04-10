// firebase-sync.js — Firebase Realtime Database Sync Layer
// v2.0 — Enhanced with write status logging and visible feedback
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, onValue, set, push, get, update } from 'firebase/database';

// Firebase configuration — from user's haptic-ada project
const firebaseConfig = {
  apiKey: "AIzaSyCgg0-9FjAAOChVWTQ9ASApGNYNEnXOSRw",
  authDomain: "haptic-ada.firebaseapp.com",
  databaseURL: "https://haptic-ada-default-rtdb.firebaseio.com",
  projectId: "haptic-ada",
  storageBucket: "haptic-ada.firebasestorage.app",
  messagingSenderId: "318369714394",
  appId: "1:318369714394:android:d56eb7b35be072643215e3"
};

let app, db;
let connectionState = 'disconnected';
let listeners = new Map();
let offlineQueue = [];
let writeCount = 0;
let lastWriteTime = 0;
let statusEl = null;

function updateStatusBadge(status, msg) {
  if (!statusEl) statusEl = document.getElementById('firebase-status');
  if (!statusEl) return;
  
  statusEl.textContent = msg;
  statusEl.className = 'firebase-status ' + status;
  
  if (status === 'writing') {
    // Flash green then fade
    setTimeout(() => {
      if (statusEl.classList.contains('writing')) {
        statusEl.className = 'firebase-status';
        statusEl.textContent = `Firebase: ${writeCount} writes`;
      }
    }, 800);
  }
}

export function initFirebase() {
  try {
    app = initializeApp(firebaseConfig);
    db = getDatabase(app);
    connectionState = 'connected';
    console.log('[Firebase] ✓ Initialized — DB URL:', firebaseConfig.databaseURL);
    updateStatusBadge('writing', 'Firebase: Connected ✓');

    // Flush offline queue
    while (offlineQueue.length > 0) {
      const { path, data, merge } = offlineQueue.shift();
      _writeToPath(path, data, merge);
    }

    return true;
  } catch (err) {
    console.error('[Firebase] ✗ Init failed:', err);
    connectionState = 'error';
    updateStatusBadge('error', 'Firebase: Init Failed ✗');
    return false;
  }
}

// Subscribe to real-time telemetry
export function subscribeTelemetry(callback) {
  if (!db) {
    console.warn('[Firebase] subscribeTelemetry: DB not initialized');
    return null;
  }
  const telRef = ref(db, 'belt_telemetry');
  const unsub = onValue(telRef, (snapshot) => {
    const data = snapshot.val();
    if (data) callback(data);
  }, (error) => {
    console.error('[Firebase] Telemetry listen error:', error.message);
    updateStatusBadge('error', 'Firebase: Read Error');
  });
  listeners.set('telemetry', unsub);
  return unsub;
}

// Subscribe to commands
export function subscribeCommands(callback) {
  if (!db) return null;
  const cmdRef = ref(db, 'belt_commands');
  const unsub = onValue(cmdRef, (snapshot) => {
    const data = snapshot.val();
    if (data) callback(data);
  });
  listeners.set('commands', unsub);
  return unsub;
}

// Subscribe to history
export function subscribeHistory(callback, limitCount = 100) {
  if (!db) return null;
  const histRef = ref(db, 'belt_history');
  const unsub = onValue(histRef, (snapshot) => {
    const data = snapshot.val();
    if (data) callback(data);
  });
  listeners.set('history', unsub);
  return unsub;
}

// Internal write helper
function _writeToPath(path, data, merge = false) {
  if (!db) {
    offlineQueue.push({ path, data, merge });
    return Promise.resolve(false);
  }
  const dbRef = ref(db, path);
  const operation = merge ? update(dbRef, data) : set(dbRef, data);
  
  return operation.then(() => {
    writeCount++;
    lastWriteTime = Date.now();
    updateStatusBadge('writing', `Firebase: Write #${writeCount} ✓`);
    return true;
  }).catch(err => {
    console.error(`[Firebase] ✗ Write to ${path} failed:`, err.message);
    updateStatusBadge('error', `Firebase: Write FAILED — ${err.code || err.message}`);
    return false;
  });
}

// Write telemetry data (merges with /belt_telemetry)
export function writeTelemetry(data) {
  const payload = {
    ...data,
    timestamp: Date.now(),
    _write_source: 'web_dashboard'
  };
  return _writeToPath('belt_telemetry', payload, true);
}

// Append to history (/belt_history)
export function pushHistory(entry) {
  if (!db) return Promise.resolve(false);
  const histRef = ref(db, 'belt_history');
  return push(histRef, {
    ...entry,
    timestamp: Date.now()
  }).then(() => {
    console.log('[Firebase] History entry pushed');
    return true;
  }).catch(err => {
    console.error('[Firebase] Push history error:', err.message);
    return false;
  });
}

// Publish command (/belt_commands)
export function publishCommand(command) {
  const payload = {
    ...command,
    updated_at: Date.now(),
    source: 'web'
  };
  console.log('[Firebase] Publishing command:', payload);
  return _writeToPath('belt_commands', payload);
}

// Get connection state
export function getConnectionState() {
  return connectionState;
}

// Get write stats
export function getWriteStats() {
  return { writeCount, lastWriteTime, connectionState };
}

// Cleanup all listeners
export function cleanup() {
  listeners.forEach((unsub, key) => {
    if (typeof unsub === 'function') unsub();
  });
  listeners.clear();
}

export { db, app };
