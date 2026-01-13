// Game state management
let myId = null;
let currentScreen = 'join';
let renderAnimationFrame = null;

// Game state
export const gameState = {
  players: new Map(), // id -> {id, name, x, y, color, score}
  items: new Map(), // id -> {id, x, y}
  arena: { w: 900, h: 600 },
  playerSize: 28,
  timeLeft: 60,
  gameOver: false,
  paused: false,
  pausedBy: null
};

// Input state
export const inputState = {
  up: false,
  down: false,
  left: false,
  right: false
};

export let lastSentInput = { ...inputState };

// Previous state for detecting changes (for audio triggers)
export let prevTimeLeft = 60;
export const prevScores = new Map(); // playerId -> score

// Helper to reset lastSentInput (matches original behavior of creating new object)
export function resetLastSentInput() {
  lastSentInput = { ...inputState };
}

// Reset previous state tracking
export function resetPrevState() {
  prevTimeLeft = 60;
  prevScores.clear();
}

// Getters and setters for state
export function getMyId() {
  return myId;
}

export function setMyId(id) {
  myId = id;
}

export function getCurrentScreen() {
  return currentScreen;
}

export function setCurrentScreen(screen) {
  currentScreen = screen;
}

export function getRenderAnimationFrame() {
  return renderAnimationFrame;
}

export function setRenderAnimationFrame(frame) {
  renderAnimationFrame = frame;
}
