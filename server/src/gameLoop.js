const config = require('./config');
const lobby = require('./lobbyState');
const { checkCollision, getRandomSpawn } = require('./helpers');
const items = require('./items');
const { broadcastGameState, broadcast } = require('./messages');

let tickInterval = null;
let timerInterval = null;

// Game tick loop
function gameTick() {
  if (!lobby.started || lobby.gameOver || lobby.paused) {
    return;
  }

  // Update each player's position based on input
  for (const player of lobby.players.values()) {
    // Check and reset expired effects (boost or slow)
    const now = Date.now();
    if (player.effectUntil && now > player.effectUntil) {
      player.speedMultiplier = 1; // Return to normal speed when effect expires
      player.effectUntil = 0;
      player.effectType = null;
    }
    
    // Calculate current speed with multiplier (boost = 2x, slow = 0.5x, normal = 1x)
    // Scale by tick interval to keep movement per second consistent
    const tickScale = config.TICK_INTERVAL / 50;
    const currentSpeed = config.BASE_SPEED * (player.speedMultiplier || 1) * tickScale;
    
    const input = player.input || { up: false, down: false, left: false, right: false };
    
    // Store old position for clamping debug
    const oldX = player.x;
    const oldY = player.y;
    
    // Calculate new position
    let newX = player.x;
    let newY = player.y;
    
    if (input.up) {
      newY = player.y - currentSpeed;
    }
    if (input.down) {
      newY = player.y + currentSpeed;
    }
    if (input.left) {
      newX = player.x - currentSpeed;
    }
    if (input.right) {
      newX = player.x + currentSpeed;
    }
    
    // Strict clamping: x and y represent top-left corner
    // Must stay within: 0 <= x <= ARENA_WIDTH - PLAYER_SIZE
    //                  0 <= y <= ARENA_HEIGHT - PLAYER_SIZE
    const minX = 0;
    const maxX = config.ARENA_WIDTH - config.PLAYER_SIZE;
    const minY = 0;
    const maxY = config.ARENA_HEIGHT - config.PLAYER_SIZE;
    
    newX = Math.max(minX, Math.min(maxX, newX));
    newY = Math.max(minY, Math.min(maxY, newY));
    
    // Debug log if clamping occurred (throttled to once per second per player)
    if (config.DEBUG && (newX !== oldX || newY !== oldY)) {
      if (!player.lastClampLog || now - player.lastClampLog > 1000) {
        console.log(`[CLAMP] player=${player.name.substring(0, 8)} old=(${Math.round(oldX)},${Math.round(oldY)}) new=(${Math.round(newX)},${Math.round(newY)})`);
        player.lastClampLog = now;
      }
    }
    
    player.x = newX;
    player.y = newY;
    
    // Check collisions with items
    for (const item of lobby.items.values()) {
      if (checkCollision(player, item)) {
        // Handle different item types
        if (item.type === config.ITEM_TYPES.COIN) {
          // Coin: score +1
          player.score = (player.score || 0) + 1;
        } else if (item.type === config.ITEM_TYPES.BOOST) {
          // Boost: speed boost for 5 seconds
          player.speedMultiplier = 2; // 2x speed
          player.effectUntil = now + config.EFFECT_DURATION;
          player.effectType = 'boost';
        } else if (item.type === config.ITEM_TYPES.SLOW) {
          // Slow affects ALL opponents (not the collector): slow every other player
          const collectorId = player.id;
          const opponents = Array.from(lobby.players.values()).filter(
            p => p.id !== collectorId
          );
          
          if (opponents.length > 0) {
            const until = now + config.EFFECT_DURATION;
            const slowedPlayerIds = [];
            
            // Apply slow to ALL opponents
            for (const opponent of opponents) {
              // Slow: reduces opponent's speed to 0.5x for 5 seconds
              // If opponent is already slowed, extend duration (use max to extend, not reset)
              const existingUntil = opponent.effectUntil || 0;
              opponent.effectUntil = Math.max(existingUntil, until);
              opponent.speedMultiplier = 0.5; // 0.5x speed
              opponent.effectType = 'slow';
              slowedPlayerIds.push(opponent.id);
            }
            
            // Log slow application
            console.log('[SLOW]', 'collector', collectorId, 'slowedPlayers', slowedPlayerIds);
            
            // Broadcast slow_applied event for all affected players
            broadcast({
              type: 'slow_applied',
              payload: {
                sourceId: collectorId,
                targetIds: slowedPlayerIds,
                until
              }
            });
          } else {
            // No opponents (only one player), item has no effect but still collected
            if (config.DEBUG) {
              console.log(`[SLOW_COLLECT] collector=${player.name} but no opponents to slow`);
            }
          }
          // Collector does NOT get slowed - slow affects all opponents only
        }
        
        // Remove item
        lobby.items.delete(item.id);
        
        // Spawn new item to maintain count
        items.spawnItem();
        
        break; // Only one item per tick
      }
    }
  }

  // Broadcast updated state
  broadcastGameState();
}

// Game timer loop
function gameTimer() {
  if (!lobby.started || lobby.gameOver || lobby.paused) {
    return;
  }
  
  lobby.timeLeft--;
  
  if (lobby.timeLeft <= 0) {
    lobby.timeLeft = 0;
    endGame();
  } else {
    // Broadcast state with updated timer
    broadcastGameState();
  }
}

// End game and determine winner
function endGame() {
  lobby.gameOver = true;
  stopTickLoop();
  stopTimer();
  
  // Calculate leaderboard
  const playersArray = Array.from(lobby.players.values())
    .map(p => ({
      id: p.id,
      name: p.name,
      score: p.score || 0,
      color: p.color
    }))
    .sort((a, b) => b.score - a.score);
  
  // Check for draw (top scores tie)
  const topScore = playersArray[0]?.score || 0;
  const tiedWinners = playersArray.filter(p => p.score === topScore);
  const isDraw = tiedWinners.length > 1;
  
  broadcast({
    type: 'game_over',
    payload: {
      leaderboard: playersArray,
      winner: isDraw ? null : playersArray[0],
      isDraw: isDraw,
      winners: isDraw ? tiedWinners : null
    }
  });
}

// Start game tick loop
function startTickLoop() {
  if (tickInterval) {
    return; // Already running
  }
  tickInterval = setInterval(gameTick, config.TICK_INTERVAL);
}

// Stop game tick loop
function stopTickLoop() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}

// Start game timer
function startTimer() {
  if (timerInterval) {
    return; // Already running
  }
  timerInterval = setInterval(gameTimer, 1000); // 1 second
}

// Stop game timer
function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

module.exports = {
  gameTick,
  gameTimer,
  endGame,
  startTickLoop,
  stopTickLoop,
  startTimer,
  stopTimer
};
