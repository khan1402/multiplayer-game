# Web Game - Multiplayer DOM Game

A real-time multiplayer browser game built with vanilla JavaScript and WebSockets.

## Project Structure

```
web game/
├── client/              # Client-side code
│   ├── index.html      # Main HTML file
│   ├── styles.css      # All styles
│   └── js/             # JavaScript modules (ES6)
│       ├── main.js     # Entry point
│       ├── config.js   # Configuration constants
│       ├── state.js    # Game state management
│       ├── dom.js      # DOM element references
│       ├── ws.js       # WebSocket handling
│       ├── ui.js       # UI functions
│       ├── lobby.js    # Lobby management
│       ├── game.js     # Game logic
│       ├── input.js    # Input handling
│       └── render.js   # Rendering loop
└── server/             # Server-side code
    ├── server.js       # Main server file (entry point)
    ├── package.json    # Node.js dependencies
    └── src/            # Server modules (CommonJS)
        ├── config.js      # Game constants
        ├── lobbyState.js  # Lobby state
        ├── helpers.js     # Utility functions
        ├── items.js       # Item spawning
        ├── gameLoop.js    # Game tick loop
        └── messages.js    # Message broadcasting
```

## How to Run

### Step 1: Start the Server

Open a terminal in the project root and run:

```bash
cd server
npm install  # Only needed once, installs dependencies (includes Express)
node server.js
```

Or use npm script:
```bash
cd server
npm start
```

The server will start and serve the game UI directly. It uses `process.env.PORT` (for Render deployment) or falls back to port 8080 (for local development).

You should see:
```
Web-game server running on port 8080
WebSocket server running on port 8080
```

### Step 2: Open the Game

Simply open your browser and navigate to the server URL:

- **Local development:** `http://localhost:8080`
- **Render deployment:** Your Render service URL (e.g., `https://your-app.onrender.com`)

The server automatically serves all client files (HTML, CSS, JavaScript) from the `/client` directory.

### Step 3: Play!

1. Enter your name (2-16 characters)
2. Click "Join"
3. Wait for at least 2 players (max 4)
4. Host clicks "Start Game"
5. Use WASD or Arrow keys to move
6. Collect yellow coins to score points
7. Collect ⚡ for speed boost, 🐢 for slow effect
8. Press Esc or P to pause/resume

## Development

### No Build Step Required

This project uses:
- **Client**: ES6 modules (native browser support)
- **Server**: CommonJS (Node.js native) with Express for static file serving

No bundler, transpiler, or build step needed! Just run the server and open it in a browser.

### Dependencies

- **Express**: Serves static files and handles HTTP routing
- **ws**: WebSocket server for real-time multiplayer communication

## Deployment (Render)

The server is configured to work on Render:

1. Set the build command: `cd server && npm install`
2. Set the start command: `cd server && npm start`
3. The server automatically uses `process.env.PORT` provided by Render
4. All client files are served from the `/client` directory
5. WebSocket connections work on the same port as HTTP

### File Structure Notes

- Old `client/client.js` can be deleted (kept as reference)
- Old `server/src/server.js` can be deleted (kept as reference)
- All functionality is now in the modular structure

## Troubleshooting

**"Failed to load module" errors:**
- The server now serves all client files automatically - no separate file server needed
- Check that `client/js/main.js` exists and has correct imports
- Ensure the server is running and accessible

**"Cannot find module" errors (server):**
- Make sure you're running from the `server/` directory
- Verify `node_modules` exists (run `npm install`)
- Ensure Express is installed: `npm install express`

**WebSocket connection errors:**
- Ensure server is running
- Check that `WS_URL` in `client/js/config.js` matches the server URL and port
- On Render, use `wss://` (secure WebSocket) if deploying with HTTPS
- The WebSocket server runs on the same port as the HTTP server

**Render deployment issues:**
- Ensure `process.env.PORT` is available (Render provides this automatically)
- Verify the start command is set correctly: `cd server && npm start`
- Check that all dependencies (including Express) are in `package.json`

## Testing Checklist

After refactoring, verify:
- ✅ Join with name works
- ✅ Lobby shows players and host correctly
- ✅ Start game works (2-4 players)
- ✅ Players move and stay within boundaries
- ✅ Coins increase score
- ✅ Boost/slow power-ups work
- ✅ Pause shows overlay; Resume works
- ✅ Quit returns to lobby
- ✅ Timer counts down and game ends correctly
