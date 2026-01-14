const http = require('http');
const express = require('express');
const path = require('path');
const fs = require('fs');
const WebSocket = require('ws');
const crypto = require('crypto');

const config = require('./src/config');
const lobby = require('./src/lobbyState');
const helpers = require('./src/helpers');
const items = require('./src/items');
const gameLoop = require('./src/gameLoop');
const messages = require('./src/messages');

// Create Express app
const app = express();

// Serve static files from /client folder
// Detect path: if server.js is in repo root, client is ./client; if in /server, client is ../client
let clientDir = path.join(__dirname, 'client');
if (!fs.existsSync(clientDir)) {
  clientDir = path.join(__dirname, '..', 'client');
}
app.use(express.static(clientDir));

// Serve index.html for root route
app.get('/', (req, res) => {
  res.sendFile(path.join(clientDir, 'index.html'));
});

// Catch-all route: serve index.html for browser navigation and refresh support
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDir, 'index.html'));
});

// Create HTTP server from Express app
const server = http.createServer(app);

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Initialize messages module with WebSocket server
messages.setWebSocketServer(wss);

wss.on('connection', (ws) => {
  let playerId = null;

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      const { type, payload } = message;

      if (type === 'join') {
        // Validate name
        const validation = helpers.validateName(payload.name);
        if (!validation.valid) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { reason: validation.reason }
          }));
          return;
        }

        const name = validation.name;

        // Check if game already started
        if (lobby.started) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { reason: 'Game has already started' }
          }));
          return;
        }

        // Check if name is taken
        if (helpers.isNameTaken(name)) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { reason: 'Name is already taken' }
          }));
          return;
        }

        // Create player with game state
        playerId = crypto.randomUUID();
        const spawn = helpers.getRandomSpawn();
        const playerIndex = lobby.players.size;
        const player = {
          id: playerId,
          name,
          x: spawn.x,
          y: spawn.y,
          color: helpers.assignColor(playerIndex),
          score: 0,
          speedMultiplier: 1,
          effectUntil: 0,
          effectType: null,
          input: { up: false, down: false, left: false, right: false }
        };
        lobby.players.set(playerId, player);

        // Assign host if none (after player is added to ensure consistency)
        if (!lobby.hostId) {
          lobby.hostId = playerId;
        }
        
        // Safety check: ensure hostId is valid
        helpers.ensureValidHost();

        console.log('[JOIN]', {
          playerId,
          hostId: lobby.hostId,
          players: Array.from(lobby.players.keys())
        });

        // Send joined confirmation
        ws.send(JSON.stringify({
          type: 'joined',
          payload: { id: playerId }
        }));

        // Broadcast lobby update
        messages.broadcastLobbyUpdate();

        // Broadcast join message
        messages.broadcast({
          type: 'message',
          payload: { text: `${name} joined the lobby` }
        });
      } else if (type === 'start_game') {
        // Only host can start
        if (playerId !== lobby.hostId) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { reason: 'Only the host can start the game' }
          }));
          return;
        }

        // Require at least 2 players
        if (lobby.players.size < 2) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { reason: 'Need at least 2 players to start' }
          }));
          return;
        }

        // Check if already started
        if (lobby.started) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { reason: 'Game has already started' }
          }));
          return;
        }

        // Start the game
        lobby.started = true;
        lobby.gameOver = false;
        lobby.timeLeft = config.GAME_DURATION;
        const hostName = lobby.players.get(lobby.hostId)?.name || 'Host';

        // Reset all player effects when starting a new game
        for (const p of lobby.players.values()) {
          p.score = 0;
          p.speedMultiplier = 1;
          p.effectUntil = 0;
          p.effectType = null;
        }

        // Initialize items
        items.initializeItems();

        // Start tick loop and timer
        gameLoop.startTickLoop();
        gameLoop.startTimer();

        // Prepare initial game state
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

        // Broadcast game start with initial state
        messages.broadcast({
          type: 'game_start',
          payload: {
            players: playersArray,
            items: itemsArray,
            arena: { w: config.ARENA_WIDTH, h: config.ARENA_HEIGHT },
            playerSize: config.PLAYER_SIZE,
            timeLeft: lobby.timeLeft
          }
        });

        // Broadcast message
        messages.broadcast({
          type: 'message',
          payload: { text: `${hostName} started the game` }
        });
      } else if (type === 'input') {
        // Handle input from client (ignore if paused)
        if (lobby.paused) {
          return; // Don't process input when paused
        }
        
        if (!playerId || !lobby.players.has(playerId)) {
          return; // Player not found
        }

        const player = lobby.players.get(playerId);
        if (player && payload) {
          // Update input state (server-authoritative)
          player.input = {
            up: Boolean(payload.up),
            down: Boolean(payload.down),
            left: Boolean(payload.left),
            right: Boolean(payload.right)
          };
        }
      } else if (type === 'pause') {
        // Handle pause request
        if (!lobby.started || lobby.gameOver || lobby.paused) {
          return; // Game not running or already paused
        }

        if (!playerId || !lobby.players.has(playerId)) {
          return; // Player not found
        }

        const player = lobby.players.get(playerId);
        lobby.paused = true;
        lobby.pausedBy = player.name;

        // Stop tick loop and timer
        gameLoop.stopTickLoop();
        gameLoop.stopTimer();

        // Broadcast pause message
        messages.broadcast({
          type: 'message',
          payload: { text: `${player.name} paused the game` }
        });

        // Broadcast game paused state with new format
        messages.broadcast({
          type: 'paused',
          payload: { by: player.name }
        });

        if (config.DEBUG) {
          console.log('[PAUSE]', { by: player.name });
        }
      } else if (type === 'resume') {
        // Handle resume request
        if (!lobby.started || lobby.gameOver || !lobby.paused) {
          return; // Game not running or not paused
        }

        if (!playerId || !lobby.players.has(playerId)) {
          return; // Player not found
        }

        const player = lobby.players.get(playerId);
        const pausedBy = lobby.pausedBy;
        lobby.paused = false;
        lobby.pausedBy = null;

        // Resume tick loop and timer
        gameLoop.startTickLoop();
        gameLoop.startTimer();

        // Broadcast resume message
        messages.broadcast({
          type: 'message',
          payload: { text: `${player.name} resumed the game` }
        });

        // Broadcast game resumed state with new format
        messages.broadcast({
          type: 'resumed',
          payload: { by: player.name }
        });

        // Broadcast updated state
        messages.broadcastGameState();

        if (config.DEBUG) {
          console.log('[RESUME]', { by: player.name, wasPausedBy: pausedBy });
        }
      } else if (type === 'quit') {
        // Handle quit request
        if (!lobby.started) {
          return; // Game not started
        }

        if (!playerId || !lobby.players.has(playerId)) {
          return; // Player not found
        }

        const player = lobby.players.get(playerId);
        const playerName = player.name;

        // Stop tick loop and timer
        gameLoop.stopTickLoop();
        gameLoop.stopTimer();

        // End round gracefully (set gameOver=true to prevent further actions)
        lobby.gameOver = true;

        // Broadcast quit message
        messages.broadcast({
          type: 'message',
          payload: { text: `${playerName} quit the game` }
        });

        // Reset game state (similar to reset_game but triggered by quit)
        lobby.items.clear();

        // Reset all players
        for (const p of lobby.players.values()) {
          p.score = 0;
          p.speedMultiplier = 1;
          p.effectUntil = 0;
          p.effectType = null;
          // Reset position to random spawn
          const spawn = helpers.getRandomSpawn();
          p.x = spawn.x;
          p.y = spawn.y;
        }

        // Reset game state
        lobby.started = false;
        lobby.paused = false;
        lobby.pausedBy = null;
        lobby.timeLeft = config.GAME_DURATION;

        // Reassign host if needed
        helpers.ensureValidHost();

        // Broadcast quit message with new format
        messages.broadcast({
          type: 'quit',
          payload: { by: playerName }
        });

        // Broadcast lobby update to return to lobby
        messages.broadcastLobbyUpdate();

        if (config.DEBUG) {
          console.log('[QUIT]', { by: playerName });
        }
      } else if (type === 'reset_game') {
        // Handle game reset (anyone can reset, or make it host-only if preferred)
        if (!lobby.started) {
          // Game not started, nothing to reset
          return;
        }

        // Stop tick and timer loops
        gameLoop.stopTickLoop();
        gameLoop.stopTimer();

        // Clear items
        lobby.items.clear();

        // Reset all players
        for (const player of lobby.players.values()) {
          player.score = 0;
          player.speedMultiplier = 1;
          player.effectUntil = 0;
          player.effectType = null;
          // Reset position to random spawn
          const spawn = helpers.getRandomSpawn();
          player.x = spawn.x;
          player.y = spawn.y;
        }

        // Reset game state
        lobby.started = false;
        lobby.gameOver = false;
        lobby.timeLeft = config.GAME_DURATION;

        // Reassign host if needed
        helpers.ensureValidHost();

        // Broadcast reset message and lobby update
        messages.broadcast({
          type: 'game_reset',
          payload: {}
        });

        // Broadcast lobby update to return to lobby
        messages.broadcastLobbyUpdate();
        
        if (config.DEBUG) {
          console.log('[RESET_GAME] Game reset, players returned to lobby');
        }
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        payload: { reason: 'Invalid message format' }
      }));
    }
  });

  ws.on('close', () => {
    if (playerId && lobby.players.has(playerId)) {
      const player = lobby.players.get(playerId);
      const playerName = player.name;
      const wasHost = playerId === lobby.hostId;

      // Remove player
      lobby.players.delete(playerId);

      if (lobby.started) {
        // Game is running - broadcast updated state
        if (lobby.players.size === 0) {
          // No players left, stop game
          lobby.started = false;
          lobby.gameOver = true;
          gameLoop.stopTickLoop();
          gameLoop.stopTimer();
        } else {
          // Assign new host if needed (game is running)
          if (wasHost) {
            // Immediately reassign host to another player
            helpers.ensureValidHost();
          } else {
            // Safety check: ensure hostId is still valid
            helpers.ensureValidHost();
          }
          // Broadcast updated game state
          messages.broadcastGameState();
        }
      } else {
        // Lobby mode - assign new host if needed
        if (wasHost) {
          console.log('[HOST_DISCONNECT_BEFORE]', {
            oldHostId: lobby.hostId
          });
          // Immediately reassign host to another player (don't set to null first)
          helpers.ensureValidHost();
          console.log('[HOST_DISCONNECT_AFTER]', {
            newHostId: lobby.hostId
          });
        } else {
          // Safety check: ensure hostId is still valid even if non-host left
          helpers.ensureValidHost();
        }

        // Broadcast leave message
        messages.broadcast({
          type: 'message',
          payload: { text: `${playerName} left the lobby` }
        });

        // Broadcast lobby update
        messages.broadcastLobbyUpdate();
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Web-game server running on 0.0.0.0:${PORT}`);
  console.log(`WebSocket server running on 0.0.0.0:${PORT}`);
});
