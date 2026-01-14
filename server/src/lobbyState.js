// Lobby state
const lobby = {
  started: false,
  paused: false,
  pausedBy: null, // Player name who paused
  hostId: null,
  players: new Map(), // id -> {id, name, x, y, color, score, speedMultiplier, effectUntil, effectType, input: {up, down, left, right}}
  items: new Map(), // id -> {id, x, y, type}
  timeLeft: 60,
  gameOver: false
};

module.exports = lobby;
