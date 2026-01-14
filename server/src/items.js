const config = require('./config');
const lobby = require('./lobbyState');
const crypto = require('crypto');
const { getRandomItemPosition } = require('./helpers');

module.exports = {
  ITEM_TYPES: config.ITEM_TYPES,
  ITEM_SPAWN_POOL: config.ITEM_SPAWN_POOL,
  
  // Helper: spawn a new item with random type
  spawnItem() {
    const itemId = crypto.randomUUID();
    const position = getRandomItemPosition();
    // Randomly select from spawn pool
    const type = config.ITEM_SPAWN_POOL[Math.floor(Math.random() * config.ITEM_SPAWN_POOL.length)];
    lobby.items.set(itemId, {
      id: itemId,
      x: position.x,
      y: position.y,
      type: type
    });
    
    if (config.DEBUG) {
      const counts = {
        coin: Array.from(lobby.items.values()).filter(i => i.type === config.ITEM_TYPES.COIN).length,
        boost: Array.from(lobby.items.values()).filter(i => i.type === config.ITEM_TYPES.BOOST).length,
        slow: Array.from(lobby.items.values()).filter(i => i.type === config.ITEM_TYPES.SLOW).length
      };
      console.log(`[SPAWN_ITEM] type=${type} id=${itemId.substring(0, 8)} pos=(${Math.round(position.x)},${Math.round(position.y)}) counts=${JSON.stringify(counts)}`);
    }
    
    return itemId;
  },
  
  // Helper: initialize items when game starts
  initializeItems() {
    lobby.items.clear();
    // Spawn a mix: 6 coins, 1 boost, 1 slow
    for (let i = 0; i < config.MAX_ITEMS; i++) {
      this.spawnItem();
    }
    if (config.DEBUG) {
      console.log(`[INIT_ITEMS] Spawned ${config.MAX_ITEMS} items (random mix from pool)`);
    }
  }
};
