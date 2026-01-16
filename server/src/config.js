// Configuration constants
const ITEM_TYPES = {
  COIN: 'coin',
  BOOST: 'boost',
  SLOW: 'slow'
};

// Item spawn distribution (6 coins, 1 boost, 1 slow = 8 total)
const ITEM_SPAWN_POOL = [
  ...Array(6).fill(ITEM_TYPES.COIN),
  ITEM_TYPES.BOOST,
  ITEM_TYPES.SLOW
];

module.exports = {
  PORT: 8080,
  ARENA_WIDTH: 900,
  ARENA_HEIGHT: 600,
  PLAYER_SIZE: 28,
  ITEM_SIZE: 18,
  BASE_SPEED: 6, // pixels per tick
  TICK_INTERVAL: 16, // ~60 ticks per second
  GAME_DURATION: 60, // seconds
  MAX_ITEMS: 8, // keep this many items alive
  EFFECT_DURATION: 5000, // milliseconds (5 seconds)
  DEBUG: true,
  ITEM_TYPES: ITEM_TYPES,
  ITEM_SPAWN_POOL: ITEM_SPAWN_POOL,
  // Color palette for players
  PLAYER_COLORS: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A']
};
