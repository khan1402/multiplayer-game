import * as dom from './dom.js';
import { gameState, setCurrentScreen } from './state.js';
import { stopRenderLoop } from './render.js';

// Switch screen
export function showScreen(screenName) {
  dom.joinScreen.classList.remove('active');
  dom.lobbyScreen.classList.remove('active');
  dom.gameScreen.classList.remove('active');
  
  if (screenName === 'join') {
    dom.joinScreen.classList.add('active');
    stopRenderLoop();
  } else if (screenName === 'lobby') {
    dom.lobbyScreen.classList.add('active');
    stopRenderLoop();
  } else if (screenName === 'game') {
    dom.gameScreen.classList.add('active');
  }
  
  setCurrentScreen(screenName);
}

// Show error message
export function showError(message) {
  dom.joinError.textContent = message;
  dom.joinError.classList.add('show');
}

// Hide error message
export function hideError() {
  dom.joinError.classList.remove('show');
}

// Show status message
export function showStatusMessage(text) {
  dom.statusMessage.textContent = text;
  dom.statusMessage.classList.add('show');
  // Auto-hide after 5 seconds
  setTimeout(() => {
    dom.statusMessage.classList.remove('show');
  }, 5000);
}

// Update timer display
export function updateTimer() {
  if (!dom.timerDisplay) return;
  const timeLeft = gameState.timeLeft;
  dom.timerDisplay.textContent = Math.max(0, Math.ceil(timeLeft));
  
  // Add warning class when time is low
  if (timeLeft <= 10) {
    dom.timerDisplay.classList.add('warning');
  } else {
    dom.timerDisplay.classList.remove('warning');
  }
}

// Hide game over overlay
export function hideGameOver() {
  if (dom.gameOverOverlay) {
    dom.gameOverOverlay.style.display = 'none';
  }
}

// Show pause overlay
export function showPauseOverlay(playerName) {
  if (dom.pausedByName && playerName) {
    dom.pausedByName.textContent = playerName;
  }
  if (dom.pauseOverlay) {
    dom.pauseOverlay.style.display = 'flex';
  }
}

// Hide pause overlay
export function hidePauseOverlay() {
  if (dom.pauseOverlay) {
    dom.pauseOverlay.style.display = 'none';
  }
}
