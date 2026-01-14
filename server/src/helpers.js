const config = require('./config');
const lobby = require('./lobbyState');
const crypto = require('crypto');

// Helper: validate player name
function validateName(name) {
  if (!name || typeof name !== 'string') {
    return { valid: false, reason: 'Name is required' };
  }
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 16) {
    return { valid: false, reason: 'Name must be 2-16 characters' };
  }
  if (!/^[a-zA-Z0-9 _-]+$/.test(trimmed)) {
    return { valid: false, reason: 'Name can only contain letters, numbers, spaces, _, and -' };
  }
  return { valid: true, name: trimmed };
}

// Helper: check if name is taken (case-insensitive)
function isNameTaken(name) {
  const lowerName = name.toLowerCase();
  for (const player of lobby.players.values()) {
    if (player.name.toLowerCase() === lowerName) {
      return true;
    }
  }
  return false;
}

// Helper: ensure hostId points to a valid player, reassign if needed
function ensureValidHost() {
  if (lobby.players.size === 0) {
    lobby.hostId = null;
    return;
  }

  // If hostId is missing or invalid, assign to first player
  if (!lobby.hostId || !lobby.players.has(lobby.hostId)) {
    const firstPlayer = lobby.players.values().next().value;
    if (firstPlayer) {
      const wasNewAssignment = !lobby.hostId;
      lobby.hostId = firstPlayer.id;
      // Note: broadcast message should be handled by caller if needed
    }
  }
}

// Helper: assign new host if needed (legacy, now uses ensureValidHost)
function assignNewHost() {
  ensureValidHost();
}

// Helper: get random spawn position
function getRandomSpawn() {
  return {
    x: Math.random() * (config.ARENA_WIDTH - config.PLAYER_SIZE),
    y: Math.random() * (config.ARENA_HEIGHT - config.PLAYER_SIZE)
  };
}

// Helper: get random item position
function getRandomItemPosition() {
  return {
    x: Math.random() * (config.ARENA_WIDTH - config.ITEM_SIZE),
    y: Math.random() * (config.ARENA_HEIGHT - config.ITEM_SIZE)
  };
}

// Helper: calculate distance between two points
function getDistance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

// Helper: check collision between player and item
function checkCollision(player, item) {
  const playerCenterX = player.x + config.PLAYER_SIZE / 2;
  const playerCenterY = player.y + config.PLAYER_SIZE / 2;
  const itemCenterX = item.x + config.ITEM_SIZE / 2;
  const itemCenterY = item.y + config.ITEM_SIZE / 2;
  
  const distance = getDistance(playerCenterX, playerCenterY, itemCenterX, itemCenterY);
  const collisionDistance = (config.PLAYER_SIZE / 2) + (config.ITEM_SIZE / 2);
  
  return distance < collisionDistance;
}

// Helper: assign color to player (reuse colors if needed)
function assignColor(playerIndex) {
  return config.PLAYER_COLORS[playerIndex % config.PLAYER_COLORS.length];
}

module.exports = {
  validateName,
  isNameTaken,
  ensureValidHost,
  assignNewHost,
  getRandomSpawn,
  getRandomItemPosition,
  getDistance,
  checkCollision,
  assignColor
};
