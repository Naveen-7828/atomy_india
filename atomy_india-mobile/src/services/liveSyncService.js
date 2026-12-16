import { API_BASE } from './api';

const HTTP_BASE = String(API_BASE || '').trim().replace(/\/+$/, '').replace(/\/api$/, '');
const WS_URL = `${HTTP_BASE.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')}/ws/sync`;

let socket = null;
let pingTimer = null;
let reconnectTimer = null;
let reconnectDelay = 3000;
const listeners = new Set();

function ensureConnected() {
  if (typeof WebSocket === 'undefined' || !WS_URL.startsWith('ws')) return;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  try {
    socket = new WebSocket(WS_URL);

    socket.onopen = () => {
      reconnectDelay = 3000;
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        try {
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send('ping');
          }
        } catch {}
      }, 25000);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (!data || !data.type || data.type === 'CONNECTED' || data.type === 'PONG') return;
        listeners.forEach((cb) => {
          try {
            cb(data);
          } catch {}
        });
      } catch {}
    };

    socket.onclose = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      socket = null;
      if (listeners.size > 0 && !reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          reconnectDelay = Math.min(reconnectDelay * 1.5, 15000);
          ensureConnected();
        }, reconnectDelay);
      }
    };

    socket.onerror = () => {
      try {
        socket?.close();
      } catch {}
    };
  } catch {}
}

export function subscribeLiveSync(callback) {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);
  ensureConnected();
  return () => {
    listeners.delete(callback);
  };
}
