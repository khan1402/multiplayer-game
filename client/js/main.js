import { DEBUG, WS_URL } from './config.js';
import { setMyId, getMyId, getCurrentScreen } from './state.js';
import * as dom from './dom.js';
import { connect, setMessageHandler, send, getWebSocket } from './ws.js';
import { showScreen, showError, hideError, showStatusMessage } from './ui.js';
import { updateLobby } from './lobby.js';
import { initializeGame, updateGameState, handleGameOver, handleGameReset, handleGamePaused, handleGameResumed, handleGameQuit } from './game.js';
import { setupInputListeners } from './input.js';
import { startRenderLoop } from './render.js';
import { initAudio } from './audio.js';

// Handle incoming messages
function handleMessage(message) {
  const { type, payload } = message;
  // Debug: track state messages per second
  if (!handleMessage._stateCount) {
    handleMessage._stateCount = 0;
    handleMessage._stateLastTs = performance.now();
  }

  switch (type) {
    case 'error':
      showError(payload.reason);
      break;

    case 'joined':
      setMyId(payload.id);
      console.log('[CLIENT_JOINED]', {
        myId: payload.id
      });
      showScreen('lobby');
      hideError();
      break;

    case 'lobby_update':
      if (DEBUG) {
        console.log('[CLIENT_LOBBY_UPDATE]', {
          myId: getMyId(),
          hostId: payload.hostId,
          playersLength: payload.players?.length || 0
        });
      }
      updateLobby(payload);
      break;

    case 'message':
      showStatusMessage(payload.text);
      break;

    case 'game_start':
      initializeGame(payload);
      showScreen('game');
      startRenderLoop();
      break;

    case 'state':
      // Debug: log msgs/sec for state updates
      handleMessage._stateCount += 1;
      const now = performance.now();
      const elapsedMs = now - handleMessage._stateLastTs;
      if (elapsedMs >= 1000) {
        const rate = (handleMessage._stateCount / (elapsedMs / 1000)).toFixed(1);
        console.log(`[STATE_RATE] ${rate} msgs/sec`);
        handleMessage._stateCount = 0;
        handleMessage._stateLastTs = now;
      }
      updateGameState(payload);
      break;

    case 'game_over':
      handleGameOver(payload);
      break;

    case 'game_reset':
      handleGameReset();
      break;

    case 'paused':
      handleGamePaused(payload);
      break;

    case 'resumed':
      handleGameResumed(payload);
      break;

    case 'quit':
      handleGameQuit(payload);
      break;

    default:
      console.log('Unknown message type:', type);
  }
}

// Send join message
function sendJoin(name) {
  send('join', { name });
}

// Join button handler
dom.joinBtn.addEventListener('click', () => {
  // Initialize audio on user gesture (Join button click)
  initAudio();
  
  const name = dom.playerNameInput.value.trim();
  if (!name) {
    showError('Please enter a name');
    return;
  }

  const ws = getWebSocket();
  if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
    const newWs = connect();
    setMessageHandler(handleMessage);
    // Wait for connection before sending
    newWs.addEventListener('open', function onOpen() {
      newWs.removeEventListener('open', onOpen);
      sendJoin(name);
    }, { once: true });
  } else if (ws.readyState === WebSocket.OPEN) {
    sendJoin(name);
  } else {
    // Connection is connecting (CONNECTING state), wait for it
    ws.addEventListener('open', function onOpen() {
      ws.removeEventListener('open', onOpen);
      sendJoin(name);
    }, { once: true });
  }
});

// Start button handler
dom.startBtn.addEventListener('click', () => {
  // Initialize audio on user gesture (Start button click) if not already initialized
  initAudio();
  
  const ws = getWebSocket();
  if (ws && ws.readyState === WebSocket.OPEN) {
    send('start_game', {});
  }
});

// Enter key on name input
dom.playerNameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    dom.joinBtn.click();
  }
});

// Pause button handler
if (dom.pauseBtn) {
  dom.pauseBtn.addEventListener('click', () => {
    if (getCurrentScreen() === 'game') {
      const ws = getWebSocket();
      if (ws && ws.readyState === WebSocket.OPEN) {
        send('pause', {});
      }
    }
  });
}

// Resume button handler
if (dom.resumeBtn) {
  dom.resumeBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent event bubbling
    console.log('[DEBUG] Resume button clicked');
    if (getCurrentScreen() === 'game') {
      const ws = getWebSocket();
      if (ws && ws.readyState === WebSocket.OPEN) {
        send('resume', {});
      }
    }
  });
}

// Quit button handler
if (dom.quitBtn) {
  dom.quitBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent event bubbling
    if (getCurrentScreen() === 'game') {
      const ws = getWebSocket();
      if (ws && ws.readyState === WebSocket.OPEN) {
        send('quit', {});
      }
    }
  });
}

// Play Again button handler (server reset - same as Back to Lobby)
if (dom.playAgainBtn) {
  dom.playAgainBtn.addEventListener('click', () => {
    const ws = getWebSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      send('reset_game', {});
    }
  });
}

// Back to Lobby button handler (server reset)
if (dom.backToLobbyBtn) {
  dom.backToLobbyBtn.addEventListener('click', () => {
    const ws = getWebSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      send('reset_game', {});
    }
  });
}

// Set up input listeners
setupInputListeners();

// Set up message handler first, then connect
setMessageHandler(handleMessage);
connect();
