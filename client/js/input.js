import { gameState, inputState, lastSentInput, resetLastSentInput } from './state.js';
import { getCurrentScreen, getMyId } from './state.js';
import { send, getWebSocket } from './ws.js';
import { DEBUG } from './config.js';
import { initAudio } from './audio.js';

// Track if audio has been initialized (for first keypress fallback)
let audioInitialized = false;

// Send input to server
function sendInput() {
  // Don't send input when paused
  if (gameState.paused) {
    return;
  }
  
  // Only send if input changed
  if (JSON.stringify(inputState) !== JSON.stringify(lastSentInput)) {
    const ws = getWebSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      send('input', { ...inputState });
      resetLastSentInput();
    }
  }
}

// Handle keyboard input
function handleKeyDown(e) {
  if (getCurrentScreen() !== 'game' || gameState.gameOver) return;
  
  const key = e.key.toLowerCase();
  const activeElement = document.activeElement;
  const isTyping = activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA');
  
  // Handle pause/resume keys (Esc or P) - work even when paused
  if (!isTyping && (key === 'escape' || key === 'p')) {
    e.preventDefault();
    if (getCurrentScreen() === 'game') {
      const ws = getWebSocket();
      if (ws && ws.readyState === WebSocket.OPEN) {
        if (gameState.paused) {
          // Resume game
          console.log('[DEBUG] Resume key pressed (Esc/P)');
          send('resume', {});
        } else {
          // Pause game
          console.log('[DEBUG] Pause key pressed (Esc/P)');
          send('pause', {});
        }
      }
    }
    return;
  }
  
  // Block movement input when paused
  if (gameState.paused) return;
  
  // Movement keys that should not scroll the page
  const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];
  const isMovementKey = movementKeys.includes(key);
  
  // Initialize audio on first movement keypress (fallback unlock)
  if (isMovementKey && !audioInitialized) {
    initAudio();
    audioInitialized = true;
  }
  
  // Prevent page scrolling for movement keys (unless typing in input)
  if (isMovementKey && !isTyping) {
    e.preventDefault();
  }
  
  let changed = false;
  
  if (key === 'w' || key === 'arrowup') {
    if (!inputState.up) {
      inputState.up = true;
      changed = true;
    }
  }
  if (key === 's' || key === 'arrowdown') {
    if (!inputState.down) {
      inputState.down = true;
      changed = true;
    }
  }
  if (key === 'a' || key === 'arrowleft') {
    if (!inputState.left) {
      inputState.left = true;
      changed = true;
    }
  }
  if (key === 'd' || key === 'arrowright') {
    if (!inputState.right) {
      inputState.right = true;
      changed = true;
    }
  }
  
  if (changed) {
    sendInput();
  }
}

function handleKeyUp(e) {
  if (getCurrentScreen() !== 'game' || gameState.gameOver || gameState.paused) return;
  
  const key = e.key.toLowerCase();
  
  // Movement keys that should not scroll the page
  const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];
  const isMovementKey = movementKeys.includes(key);
  
  // Don't prevent default if user is typing in an input or textarea
  const activeElement = document.activeElement;
  const isTyping = activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA');
  
  // Prevent page scrolling for movement keys (unless typing in input)
  if (isMovementKey && !isTyping) {
    e.preventDefault();
  }
  
  let changed = false;
  
  if (key === 'w' || key === 'arrowup') {
    if (inputState.up) {
      inputState.up = false;
      changed = true;
    }
  }
  if (key === 's' || key === 'arrowdown') {
    if (inputState.down) {
      inputState.down = false;
      changed = true;
    }
  }
  if (key === 'a' || key === 'arrowleft') {
    if (inputState.left) {
      inputState.left = false;
      changed = true;
    }
  }
  if (key === 'd' || key === 'arrowright') {
    if (inputState.right) {
      inputState.right = false;
      changed = true;
    }
  }
  
  if (changed) {
    sendInput();
  }
}

// Clear inputs on window blur (prevent stuck keys)
function handleBlur() {
  if (inputState.up || inputState.down || inputState.left || inputState.right) {
    inputState.up = false;
    inputState.down = false;
    inputState.left = false;
    inputState.right = false;
    sendInput();
  }
}

// Set up keyboard listeners
export function setupInputListeners() {
  // Remove any existing debug line on initialization
  const existingDebugLine = document.getElementById('debug-boundary-line');
  if (existingDebugLine) {
    existingDebugLine.remove();
  }

  // Set up keyboard listeners (passive: false to allow preventDefault)
  document.addEventListener('keydown', handleKeyDown, { passive: false });
  document.addEventListener('keyup', handleKeyUp, { passive: false });
  window.addEventListener('blur', handleBlur);
}
