const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBaseUrl = isLocalhost
  ? 'http://localhost:8085/api'
  : 'https://atomy-india-368j.onrender.com/api';
const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).trim().replace(/\/+$/, '');
const HTTP_BASE = rawBase.replace(/\/api$/, '');
const WS_URL = `${HTTP_BASE.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')}/ws/sync`;

let socket = null;
let pingTimer = null;
let reconnectTimer = null;
let reconnectDelay = 3000;
const listeners = new Set();

function ensureConnected() {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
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
        window.dispatchEvent(new CustomEvent('atomy:live-sync', { detail: data }));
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
