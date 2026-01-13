import { showError } from './ui.js';

let ws = null;
let messageHandler = null;

// Connect to WebSocket
export function connect() {
  // Close existing connection if any
  if (ws && ws.readyState !== WebSocket.CLOSED) {
    ws.close();
  }
  
  // Build WebSocket URL: use localhost:8080 for dev (client on 3000), same-origin for production
  let wsUrl;
  if (location.hostname === 'localhost' && location.port === '3000') {
    // Local dev: client on 3000, server on 8080
    wsUrl = 'ws://localhost:8080';
  } else {
    // Production: same origin (Fly.io / Render)
    const wsProtocol = (location.protocol === "https:") ? "wss" : "ws";
    wsUrl = `${wsProtocol}://${location.host}`;
  }
  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log('Connected to server');
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    showError('Connection error. Please refresh the page.');
  };

  ws.onclose = () => {
    console.log('Connection closed');
    // Optionally reconnect or show message
  };

  // Set up message handler if it was already registered
  if (messageHandler) {
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        messageHandler(message);
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };
  }

  return ws;
}

// Get WebSocket instance
export function getWebSocket() {
  return ws;
}

// Set WebSocket message handler (called from main.js)
export function setMessageHandler(handler) {
  messageHandler = handler;
  if (ws) {
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        handler(message);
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
