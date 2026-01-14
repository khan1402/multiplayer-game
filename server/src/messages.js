const config = require('./config');
const lobby = require('./lobbyState');
const WebSocket = require('ws');

// Reference to wss (will be set by server.js)
let wss = null;

function setWebSocketServer(server) {
  wss = server;
}

// Helper: broadcast to all clients
function broadcast(message) {
  if (!wss) {
    console.error('[BROADCAST] WebSocket server not initialized');
    return;
  }
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  });
}

// Helper: send lobby update to all clients
function broadcastLobbyUpdate() {
  const { ensureValidHost } = require('./helpers');
  // Safety check: ensure hostId is valid before broadcasting
  ensureValidHost();

  console.log('[LOBBY_UPDATE]', {
    hostId: lobby.hostId,
    players: Array.from(lobby.players.values()).map(p => ({
      id: p.id,
      name: p.name
    }))
  });

  broadcast({
    type: 'lobby_update',
    payload: {
      players: Array.from(lobby.players.values()).map(p => ({ id: p.id, name: p.name })),
      hostId: lobby.hostId,
      started: lobby.started
    }
  });
}

// Helper: broadcast game state
function broadcastGameState() {
  const playersArray = Array.from(lobby.players.values()).map(p => ({
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    color: p.color,
    score: p.score || 0,
    speedMultiplier: p.speedMultiplier || 1,
    effectType: p.effectType || null
  }));
  
  const itemsArray = Array.from(lobby.items.values());
  
  broadcast({
    type: 'state',
    payload: {
      players: playersArray,
      items: itemsArray,
      arena: { w: config.ARENA_WIDTH, h: config.ARENA_HEIGHT },
      playerSize: config.PLAYER_SIZE,
      timeLeft: lobby.timeLeft
    }
  });
}

module.exports = {
  setWebSocketServer,
  broadcast,
  broadcastLobbyUpdate,
  broadcastGameState
};
