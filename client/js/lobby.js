import * as dom from './dom.js';
import { getMyId } from './state.js';

// Update lobby display
export function updateLobby(data) {
  const { players, hostId, started } = data;
  const myId = getMyId();
  console.log('[CLIENT_LOBBY_UPDATE]', {
    myId,
    hostId,
    players
  });

  // Update player count
  dom.playerCount.textContent = players.length;

  // Clear and populate player list
  dom.playerList.innerHTML = '';
  players.forEach((player) => {
    const li = document.createElement('li');
    const nameSpan = document.createElement('span');
    nameSpan.className = 'player-name';
    nameSpan.textContent = player.name;
    li.appendChild(nameSpan);

    if (player.id === hostId) {
      const badge = document.createElement('span');
      badge.className = 'host-badge';
      badge.textContent = 'Host';
      li.appendChild(badge);
    }

    dom.playerList.appendChild(li);
  });

  // Show/hide Start button
  const isHost = myId === hostId;
  const canStart = !started && players.length >= 2 && players.length <= 4;

  if (isHost && canStart) {
      dom.startBtn.style.display = 'block';
      dom.waitingMessage.style.display = 'none';
  } else {
      dom.startBtn.style.display = 'none';
      if (started) {
          dom.waitingMessage.textContent = 'Game has started';
          dom.waitingMessage.style.display = 'block';
      } else if (players.length < 2) {
          dom.waitingMessage.textContent = 'Waiting for players... (need at least 2)';
          dom.waitingMessage.style.display = 'block';
      } else if (players.length > 4) {
          dom.waitingMessage.textContent = 'Too many players (max 4)';
          dom.waitingMessage.style.display = 'block';
      } else if (!isHost) {
          dom.waitingMessage.textContent = 'Waiting for host to start...';
          dom.waitingMessage.style.display = 'block';
      }
  }
}
