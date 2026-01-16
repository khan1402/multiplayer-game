import { gameState, getRenderAnimationFrame, setRenderAnimationFrame } from './state.js';
import { updatePlayerPosition, updateItemPosition } from './game.js';
import { DEBUG } from './config.js';
import * as dom from './dom.js';

// Render loop using requestAnimationFrame
let fpsLastTime = performance.now();
let fpsFrames = 0;
function updateFpsMeter(now) {
  const fpsEl = document.getElementById('fps-meter');
  if (!fpsEl) return;
  fpsFrames += 1;
  const elapsed = now - fpsLastTime;
  if (elapsed >= 1000) {
    const fps = (fpsFrames / (elapsed / 1000)).toFixed(1);
    fpsEl.textContent = `FPS: ${fps}`;
    fpsFrames = 0;
    fpsLastTime = now;
  }
}

function render() {
  const now = performance.now();
  // Update all player positions
  for (const [id, player] of gameState.players.entries()) {
    updatePlayerPosition(id, player.x, player.y);
  }
  
  // Update all item positions
  for (const [id, item] of gameState.items.entries()) {
    updateItemPosition(id, item.x, item.y);
  }
  
  // DEBUG: Show boundary and log player positions (throttled)
  if (DEBUG && gameState.players.size > 0) {
    debugBoundary();
  }

  updateFpsMeter(now);
  
  setRenderAnimationFrame(requestAnimationFrame(render));
}

// DEBUG: Visual boundary overlay and position logging
let lastDebugLog = 0;
function debugBoundary() {
  const now = Date.now();
  if (now - lastDebugLog < 1000) return; // Log once per second
  lastDebugLog = now;
  
  const ARENA_WIDTH = 900;
  const PLAYER_SIZE = 28;
  const maxX = ARENA_WIDTH - PLAYER_SIZE; // 872
  
  // Remove any existing debug line if present
  const debugLine = document.getElementById('debug-boundary-line');
  if (debugLine) {
    debugLine.remove();
  }
  
  // Log first player's position for debugging
  const firstPlayer = Array.from(gameState.players.values())[0];
  if (firstPlayer) {
    const playerDiv = document.getElementById(`player-${firstPlayer.id}`);
    if (playerDiv) {
      const rect = playerDiv.getBoundingClientRect();
      const arenaRect = dom.arena.getBoundingClientRect();
      console.log(`[DEBUG] Player "${firstPlayer.name.substring(0, 8)}":`, {
        receivedX: firstPlayer.x,
        receivedY: firstPlayer.y,
        maxX: maxX,
        arenaWidth: ARENA_WIDTH,
        playerSize: PLAYER_SIZE,
        renderedLeft: (rect.left - arenaRect.left).toFixed(1),
        renderedRight: (rect.right - arenaRect.left).toFixed(1),
        arenaContentWidth: arenaRect.width,
        playerDivWidth: rect.width
      });
    }
  }
}

export function startRenderLoop() {
  const existingFrame = getRenderAnimationFrame();
  if (existingFrame) {
    cancelAnimationFrame(existingFrame);
  }
  setRenderAnimationFrame(requestAnimationFrame(render));
}

export function stopRenderLoop() {
  const existingFrame = getRenderAnimationFrame();
  if (existingFrame) {
    cancelAnimationFrame(existingFrame);
    setRenderAnimationFrame(null);
  }
}
