import { gameState, getMyId, setMyId, prevScores, resetPrevState } from './state.js';

// Track previous timeLeft for countdown detection
let prevTimeLeft = 60;
import * as dom from './dom.js';
import { updateTimer, hideGameOver, showPauseOverlay, hidePauseOverlay, showStatusMessage } from './ui.js';
import { showScreen } from './ui.js';
import { stopRenderLoop } from './render.js';
import { getWebSocket, send } from './ws.js';
import { inputState, resetLastSentInput } from './state.js';
import { DEBUG } from './config.js';
import { playSfx } from './audio.js';

// Initialize game
export function initializeGame(data) {
  const { players, items, arena: arenaData, playerSize, timeLeft } = data;
  
  // Store arena info
  gameState.arena = arenaData;
  gameState.playerSize = playerSize;
  gameState.timeLeft = timeLeft || 60;
  gameState.gameOver = false;
  gameState.paused = false;
  gameState.pausedBy = null;
  
  // Reset previous state tracking
  resetPrevState();
  prevTimeLeft = timeLeft || 60;
  players.forEach(player => {
    prevScores.set(player.id, player.score || 0);
  });
  
  // Reset pause UI
  hidePauseOverlay();
  if (dom.pauseBtn) dom.pauseBtn.style.display = 'block';
  
  // Clear existing players and items
  gameState.players.clear();
  gameState.items.clear();
  dom.arena.innerHTML = '';
  
  // Create player DOM elements
  players.forEach(player => {
    addPlayerToArena(player);
    gameState.players.set(player.id, player);
  });
  
  // Create item DOM elements
  if (items) {
    items.forEach(item => {
      addItemToArena(item);
      gameState.items.set(item.id, item);
    });
  }
  
  // Update UI
  updateScoreboard();
  updateTimer();
  hideGameOver();
  
  // Play game start sound
  playSfx('start');
}

// Add player DOM element to arena
function addPlayerToArena(player) {
  const playerDiv = document.createElement('div');
  playerDiv.className = 'player';
  playerDiv.id = `player-${player.id}`;
  playerDiv.style.backgroundColor = player.color;
  
  // Add name label
  const nameLabel = document.createElement('span');
  nameLabel.className = 'player-name-label';
  nameLabel.textContent = player.name;
  playerDiv.appendChild(nameLabel);
  
  // Add effect icon (visible to all players)
  const effectIcon = document.createElement('span');
  effectIcon.className = 'effect-icon';
  effectIcon.id = `effect-icon-${player.id}`;
  playerDiv.appendChild(effectIcon);
  
  // Add effect label (for own player only - text label)
  if (player.id === getMyId()) {
    playerDiv.classList.add('my-player');
    const effectLabel = document.createElement('span');
    effectLabel.className = 'player-effect-label';
    effectLabel.id = `effect-${player.id}`;
    playerDiv.appendChild(effectLabel);
  }
  
  dom.arena.appendChild(playerDiv);
  
  // DEBUG: Verify DOM nesting
  const arenaElement = document.getElementById('arena');
  console.log('[DOM_NESTING_DEBUG]', {
    playerId: player.id,
    playerDivClassName: playerDiv.className,
    parentElementClassName: playerDiv.parentElement?.className || 'null',
    parentElementId: playerDiv.parentElement?.id || 'null',
    arenaContainsPlayer: arenaElement?.contains(playerDiv) || false,
    arenaId: arenaElement?.id || 'null',
    arenaClassName: arenaElement?.className || 'null'
  });
  
  updatePlayerPosition(player.id, player.x, player.y);
  updatePlayerEffect(player.id, player.effectType);
}

// Update player position in DOM
function updatePlayerPosition(playerId, x, y) {
  const playerDiv = document.getElementById(`player-${playerId}`);
  if (playerDiv) {
    playerDiv.style.transform = `translate(${x}px, ${y}px)`;
  }
}

// Update player effect visual indicators (all players)
function updatePlayerEffect(playerId, effectType) {
  const playerDiv = document.getElementById(`player-${playerId}`);
  if (!playerDiv) return;
  
  // Update effect icon (visible to all players)
  const effectIcon = document.getElementById(`effect-icon-${playerId}`);
  if (effectIcon) {
    if (effectType === 'boost') {
      effectIcon.textContent = '⚡';
      effectIcon.style.display = 'block';
    } else if (effectType === 'slow') {
      effectIcon.textContent = '❄️';
      effectIcon.style.display = 'block';
    } else {
      effectIcon.textContent = '';
      effectIcon.style.display = 'none';
    }
  }
  
  // Update player div classes for visual effects (all players)
  playerDiv.classList.remove('effect-boost', 'effect-slow');
  if (effectType === 'boost') {
    playerDiv.classList.add('effect-boost');
  } else if (effectType === 'slow') {
    playerDiv.classList.add('effect-slow');
  }
  
  // Update text label (for own player only)
  if (playerId === getMyId()) {
    const effectLabel = document.getElementById(`effect-${playerId}`);
    if (effectLabel) {
      if (effectType === 'boost') {
        effectLabel.textContent = 'BOOST';
        effectLabel.className = 'player-effect-label effect-boost';
        effectLabel.style.display = 'block';
      } else if (effectType === 'slow') {
        effectLabel.textContent = 'SLOW';
        effectLabel.className = 'player-effect-label effect-slow';
        effectLabel.style.display = 'block';
      } else {
        effectLabel.style.display = 'none';
      }
    }
  }
}

// Add item DOM element to arena
function addItemToArena(item) {
  const itemDiv = document.createElement('div');
  itemDiv.className = 'item';
  itemDiv.id = `item-${item.id}`;
  
  // Set item type styling
  const type = item.type || 'coin';
  itemDiv.setAttribute('data-type', type);
  
  if (type === 'boost') {
    itemDiv.classList.add('item-boost');
    itemDiv.textContent = '⚡';
  } else if (type === 'slow') {
    itemDiv.classList.add('item-slow');
    itemDiv.textContent = '🐢';
  } else {
    // coin (default)
    itemDiv.classList.add('item-coin');
  }
  
  dom.arena.appendChild(itemDiv);
  updateItemPosition(item.id, item.x, item.y);
}

// Update item position in DOM
function updateItemPosition(itemId, x, y) {
  const itemDiv = document.getElementById(`item-${itemId}`);
  if (itemDiv) {
    itemDiv.style.transform = `translate(${x}px, ${y}px)`;
  }
}

// Update game state from server
export function updateGameState(data) {
  const { players, items, timeLeft } = data;
  const myId = getMyId();
  
  // Detect countdown ticks (5, 4, 3, 2, 1)
  if (timeLeft !== undefined) {
    const currentTime = timeLeft;
    const oldTime = prevTimeLeft;
    
    // Check for countdown sounds (only when time decreases)
    if (oldTime > currentTime && currentTime <= 5 && currentTime >= 1) {
      if (currentTime === 1) {
        playSfx('final');
      } else if (currentTime <= 5 && currentTime > 1) {
        playSfx('tick');
      }
    }
    
    gameState.timeLeft = currentTime;
    prevTimeLeft = currentTime;
    updateTimer();
  }
  
  // Update player positions and scores
  players.forEach(player => {
    if (!gameState.players.has(player.id)) {
      // New player joined during game
      addPlayerToArena(player);
      prevScores.set(player.id, player.score || 0);
    } else {
      // Check for score/item collection (local player only)
      if (player.id === myId) {
        const prevScore = prevScores.get(player.id) || 0;
        const currentScore = player.score || 0;
        const prevPlayer = gameState.players.get(player.id);
        const prevEffectType = prevPlayer?.effectType || null;
        const currentEffectType = player.effectType || null;
        
        // Detect item collection by effect type change or score increase
        if (currentScore > prevScore) {
          // Score increased - check if it's boost or coin
          // Note: slow affects opponent, so slow collection doesn't change local player's score or effectType
          if (currentEffectType === 'boost' && prevEffectType !== 'boost') {
            // Just collected boost
            playSfx('boost');
          } else {
            // Coin collection (score increased but no effect type change)
            playSfx('coin');
          }
        } else if (currentEffectType !== prevEffectType) {
          // Effect type changed without score change (boost pickup or getting slowed by opponent)
          if (currentEffectType === 'boost') {
            playSfx('boost');
          } else if (currentEffectType === 'slow') {
            // Got slowed by opponent (slow affects opponent, not collector)
            playSfx('slow');
          }
        }
        
        // Update previous score
        prevScores.set(player.id, currentScore);
      } else {
        // Update previous score for other players (for tracking)
        prevScores.set(player.id, player.score || 0);
      }
    }
    
    gameState.players.set(player.id, player);
    // Update visual effects for all players (boost/slow indicators)
    updatePlayerEffect(player.id, player.effectType);
  });
  
  // Remove players that left
  const currentIds = new Set(players.map(p => p.id));
  for (const id of gameState.players.keys()) {
    if (!currentIds.has(id)) {
      const playerDiv = document.getElementById(`player-${id}`);
      if (playerDiv) {
        playerDiv.remove();
      }
      gameState.players.delete(id);
    }
  }
  
  // Update items
  if (items) {
    const currentItemIds = new Set(items.map(i => i.id));
    
    // Add new items
    items.forEach(item => {
      if (!gameState.items.has(item.id)) {
        addItemToArena(item);
      } else {
        // Update existing item type if changed
        const itemDiv = document.getElementById(`item-${item.id}`);
        if (itemDiv && itemDiv.getAttribute('data-type') !== item.type) {
          itemDiv.setAttribute('data-type', item.type || 'coin');
          itemDiv.className = 'item';
          itemDiv.textContent = '';
          if (item.type === 'boost') {
            itemDiv.classList.add('item-boost');
            itemDiv.textContent = '⚡';
          } else if (item.type === 'slow') {
            itemDiv.classList.add('item-slow');
            itemDiv.textContent = '🐢';
          } else {
            itemDiv.classList.add('item-coin');
          }
        }
      }
      gameState.items.set(item.id, item);
    });
    
    // Remove items that disappeared
    for (const id of gameState.items.keys()) {
      if (!currentItemIds.has(id)) {
        const itemDiv = document.getElementById(`item-${id}`);
        if (itemDiv) {
          itemDiv.remove();
        }
        gameState.items.delete(id);
      }
    }
  }
  
  // Update scoreboard
  updateScoreboard();
}

// Update scoreboard display
function updateScoreboard() {
  if (!dom.scoreboard) return;
  
  const playersArray = Array.from(gameState.players.values())
    .sort((a, b) => (b.score || 0) - (a.score || 0));
  
  dom.scoreboard.innerHTML = '';
  
  playersArray.forEach((player, index) => {
    const row = document.createElement('div');
    row.className = 'scoreboard-row';
    if (player.id === getMyId()) {
      row.classList.add('my-score');
    }
    
    const rank = document.createElement('span');
    rank.className = 'scoreboard-rank';
    rank.textContent = `${index + 1}.`;
    
    const name = document.createElement('span');
    name.className = 'scoreboard-name';
    name.textContent = player.name;
    name.style.color = player.color;
    
    const score = document.createElement('span');
    score.className = 'scoreboard-score';
    score.textContent = player.score || 0;
    
    row.appendChild(rank);
    row.appendChild(name);
    row.appendChild(score);
    dom.scoreboard.appendChild(row);
  });
}

// Handle game over
export function handleGameOver(data) {
  gameState.gameOver = true;
  stopRenderLoop();
  
  const { leaderboard, winner, isDraw, winners } = data;
  
  // Show game over overlay
  if (dom.gameOverWinner) {
    if (isDraw && winners) {
      // Draw case
      dom.gameOverWinner.textContent = 'Draw!';
      dom.gameOverWinner.style.color = '#667eea';
    } else if (winner) {
      // Single winner
      dom.gameOverWinner.textContent = `${winner.name} wins!`;
      dom.gameOverWinner.style.color = winner.color;
    } else {
      dom.gameOverWinner.textContent = 'Game Over';
      dom.gameOverWinner.style.color = '#667eea';
    }
  }
  
  if (dom.gameOverLeaderboard && leaderboard) {
    dom.gameOverLeaderboard.innerHTML = '';
    
    // If draw, show tied winners first
    if (isDraw && winners) {
      const drawHeader = document.createElement('div');
      drawHeader.className = 'draw-winners-header';
      drawHeader.textContent = 'Tied Winners:';
      dom.gameOverLeaderboard.appendChild(drawHeader);
      
      winners.forEach((player) => {
        const row = document.createElement('div');
        row.className = 'leaderboard-row draw-winner';
        
        const name = document.createElement('span');
        name.className = 'leaderboard-name';
        name.textContent = player.name;
        name.style.color = player.color;
        
        const score = document.createElement('span');
        score.className = 'leaderboard-score';
        score.textContent = player.score;
        
        row.appendChild(name);
        row.appendChild(score);
        dom.gameOverLeaderboard.appendChild(row);
      });
      
      // Add separator
      const separator = document.createElement('div');
      separator.className = 'leaderboard-separator';
      separator.textContent = 'All Scores:';
      dom.gameOverLeaderboard.appendChild(separator);
    }
    
    // Show full leaderboard
    leaderboard.forEach((player, index) => {
      const row = document.createElement('div');
      row.className = 'leaderboard-row';
      
      // Highlight if in tied winners
      if (isDraw && winners && winners.some(w => w.id === player.id)) {
        row.classList.add('draw-winner');
      }
      
      const rank = document.createElement('span');
      rank.className = 'leaderboard-rank';
      rank.textContent = `${index + 1}.`;
      
      const name = document.createElement('span');
      name.className = 'leaderboard-name';
      name.textContent = player.name;
      name.style.color = player.color;
      
      const score = document.createElement('span');
      score.className = 'leaderboard-score';
      score.textContent = player.score;
      
      row.appendChild(rank);
      row.appendChild(name);
      row.appendChild(score);
      dom.gameOverLeaderboard.appendChild(row);
    });
  }
  
  if (dom.gameOverOverlay) {
    dom.gameOverOverlay.style.display = 'flex';
  }
}

// Handle game reset (back to lobby)
export function handleGameReset() {
  // Hide game over overlay
  hideGameOver();
  
  // Stop render loop
  stopRenderLoop();
  
  // Clear input state to prevent stuck keys
  inputState.up = false;
  inputState.down = false;
  inputState.left = false;
  inputState.right = false;
  resetLastSentInput();
  
  const ws = getWebSocket();
  if (ws && ws.readyState === WebSocket.OPEN) {
    send('input', inputState);
  }
  
  // Reset game state
  gameState.gameOver = false;
  
  // Reset previous state tracking
  resetPrevState();
  prevTimeLeft = 60;
  
  // Clear arena DOM
  dom.arena.innerHTML = '';
  
  // Clear game state
  gameState.players.clear();
  gameState.items.clear();
  
  // Show lobby screen
  showScreen('lobby');
  
  // Reset pause state
  gameState.paused = false;
  gameState.pausedBy = null;
  hidePauseOverlay();
  if (dom.pauseBtn) dom.pauseBtn.style.display = 'block';
}

// Handle game paused
export function handleGamePaused(payload) {
  gameState.paused = true;
  gameState.pausedBy = payload?.by || 'Someone';
  showPauseOverlay(gameState.pausedBy);
  if (dom.pauseBtn) dom.pauseBtn.style.display = 'none';
  
  // Stop sending input updates while paused
  inputState.up = false;
  inputState.down = false;
  inputState.left = false;
  inputState.right = false;
  resetLastSentInput();
}

// Handle game resumed
export function handleGameResumed(payload) {
  console.log('[DEBUG] handleGameResumed called', payload);
  gameState.paused = false;
  gameState.pausedBy = null;
  hidePauseOverlay();
  if (dom.pauseBtn) dom.pauseBtn.style.display = 'block';
  
  // Resume rendering/input handling (render loop should continue automatically)
}

// Handle game quit
export function handleGameQuit(payload) {
  const quitBy = payload?.by || 'Someone';
  
  // Show status message
  showStatusMessage(`${quitBy} quit the game`);
  
  hideGameOver();
  hidePauseOverlay();
  stopRenderLoop();
  
  // Clear input state
  inputState.up = false;
  inputState.down = false;
  inputState.left = false;
  inputState.right = false;
  resetLastSentInput();
  
  // Reset game state
  gameState.gameOver = false;
  gameState.paused = false;
  gameState.pausedBy = null;
  
  // Clear arena DOM
  dom.arena.innerHTML = '';
  
  // Clear game state
  gameState.players.clear();
  gameState.items.clear();
  
  // Show lobby screen
  showScreen('lobby');
  
  // Reset UI
  if (dom.pauseBtn) dom.pauseBtn.style.display = 'block';
}

// Export internal functions needed by render.js
export { updatePlayerPosition, updateItemPosition };
