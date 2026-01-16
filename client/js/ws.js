import { showError } from './ui.js';

let ws = null;
let messageHandler = null;

// Connect to WebSocket (same-origin, dynamic host+port)
export function connect() {
  // Close existing connection if any
  if (ws && ws.readyState !== WebSocket.CLOSED) {
    ws.close();
  }

  // Always connect back to the same host+port that served the page
  // http  -> ws
  // https -> wss
  const wsProtocol = (location.protocol === 'https:') ? 'wss' : 'ws';
  const wsUrl = `${wsProtocol}://${location.host}`;

  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log('Connected to server:', wsUrl);
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    showError('Connection error. Please refresh the page.');
  };

  ws.onclose = () => {
    console.log('Connection closed');
    // Optionally reconnect or show message
  };

  // Attach handler if already registered
  ws.onmessage = (event) => {
    if (!messageHandler) return;
    try {
      const message = JSON.parse(event.data);
      messageHandler(message);
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  };

  return ws;
}

// Get WebSocket instance
export function getWebSocket() {
  return ws;
}

// Set WebSocket message handler (called from main.js)
export function setMessageHandler(handler) {
  messageHandler = handler;

  // If already connected, ensure handler is attached
  if (ws) {
    ws.onmessage = (event) => {
      if (!messageHandler) return;
      try {
        const message = JSON.parse(event.data);
        messageHandler(message);
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };
  }
}

// Send message to server
export function send(type, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}
