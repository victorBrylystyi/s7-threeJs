# S7 PLC Monitor — Electron App

Desktop application for monitoring and controlling Siemens S7 PLCs.  
Runs as an Electron desktop app on the dedicated server machine while serving  
web clients to other devices on the local network via browser.

---

## Architecture

```
┌──────────────────────────────────────────────────┐
│  Dedicated Server Machine (Electron App)         │
│                                                  │
│  ┌──────────────┐   ┌────────────┐  ┌─────────┐ │
│  │  PLC (S7)    │   │ WebSocket  │  │  HTTP   │ │
│  │  nodes7      │──▶│ server     │  │ server  │ │
│  │  192.168.0.10│   │ :8080      │  │  :3000  │ │
│  └──────────────┘   └─────┬──────┘  └────┬────┘ │
│                            │              │      │
│  ┌──────────────────────────────────────┐ │      │
│  │  Electron Operator Window             │ │      │
│  │  (system tray + status dashboard)    │ │      │
│  └──────────────────────────────────────┘ │      │
└────────────────────────────────────────────┼──────┘
                  LAN                        │
         ┌───────────────────────────────────┘
         ▼
  Browser Clients (any device on LAN)
  http://192.168.0.98:3000/public/
  ├── /public/          → Home (select view)
  ├── /public/2d/       → 2D Canvas animation
  ├── /public/webgl/    → Three.js WebGL 3D
  └── /public/webgpu/   → Three.js WebGPU + TSL
```

---

## PLC Configuration

| Variable  | Address         | Direction | Description              |
|-----------|----------------|-----------|--------------------------|
| `status`  | DB1001.BYTE0   | Read      | System byte              |
| `clock`   | DB1001.BYTE1   | Read      | Clock byte               |
| `pos`     | DB1001.BYTE2   | Read      | Position → drives animations (0–255) |
| `read`    | DB1002.BYTE0   | Write     | Output value from client |

**PLC setup requirements:**
- IP: `192.168.0.10`
- PUT/GET access enabled in TIA Portal
- DB1001 and DB1002: "Optimized block access" disabled

---

## Project Structure

```
s7-plc-monitor/
├── src/
│   ├── main/                   # Electron main process (TypeScript)
│   │   ├── index.ts            # Entry point: app lifecycle, IPC, tray
│   │   ├── server.ts           # Server orchestrator
│   │   ├── http-server.ts      # HTTP server (serves public/ to browsers)
│   │   ├── tray.ts             # System tray manager
│   │   ├── plc/
│   │   │   ├── connection.ts   # nodes7 PLC connection
│   │   │   └── polling.ts      # Periodic PLC data polling
│   │   ├── websocket/
│   │   │   ├── server.ts       # WebSocket server (ws library)
│   │   │   └── handlers.ts     # Message handlers (write, ping, stats)
│   │   └── shared/
│   │       ├── constants.ts    # PLC/WS/HTTP defaults, variable addresses
│   │       └── types.ts        # TypeScript interfaces
│   ├── preload/
│   │   └── index.ts            # Preload: exposes IPC API to renderer
│   ├── renderer/
│   │   ├── index.html          # Operator dashboard (Electron window)
│   │   └── main.ts             # Renderer logic
│   ├── client/                 # Browser client JS (served via HTTP)
│   │   ├── shared/
│   │   │   ├── websocket.js    # WS client with auto-reconnect
│   │   │   └── ui.js           # DOM update helpers
│   │   ├── 2d/
│   │   │   ├── index.js        # 2D app entry
│   │   │   └── renderer.js     # Canvas 2D renderer
│   │   ├── webgl/
│   │   │   ├── index.js        # WebGL app entry
│   │   │   └── scene.js        # Three.js WebGL scene
│   │   └── webgpu/
│   │       ├── index.js        # WebGPU app entry
│   │       └── scene.js        # Three.js WebGPU + TSL scene
│   └── shared/                 # Shared JS for browser clients
│       ├── constants.js
│       └── types.js
├── public/                     # Static HTML/CSS (served via HTTP)
│   ├── index.html              # Home / view selector
│   ├── 2d/
│   ├── webgl/
│   ├── webgpu/
│   └── styles/
├── resources/                  # App icons (see resources/README.md)
├── electron.vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.web.json
└── package.json
```

---

## Getting Started

### Install

```bash
pnpm install
```

> **Note:** The `.npmrc` has `shamefully-hoist=true` and `node-linker=hoisted`  
> which is required for Electron to resolve its built-in modules correctly.

### Development

```bash
pnpm dev
```

Opens the Electron operator window and starts all services:
- HTTP server on `http://0.0.0.0:3000`
- WebSocket server on `ws://0.0.0.0:8080`
- PLC connection loop (reconnects automatically)

### Build (production)

```bash
pnpm build
```

### PLC write test (without Electron)

```bash
node test-write.js
```

---

## Cube Position Control (WebGL / WebGPU)

The cube X position maps `pos` (0–255) to scene coordinates (−15 to +15):

```
pos   0   →  x = -15  (far left)
pos 127   →  x =   0  (center)
pos 255   →  x = +15  (far right)
```

Piecewise linear formula:
```javascript
const scalePos = 15;
if (rawPos <= 127) {
  cubeX = -scalePos + (rawPos / 127) * scalePos;  // 0…127 → -15…0
} else {
  cubeX = ((rawPos - 127) / 128) * scalePos;       // 127…255 → 0…+15
}
```

---

## LAN Access

After starting the app, share this URL with clients on the same network:

```
http://<server-ip>:3000/public/
```

The server IP is shown in:
- The Electron operator window
- The system tray context menu ("Copy URL")
- The terminal output on startup

---

## Tray Icon

Place your icons in `resources/`:

| File          | Platform  |
|---------------|-----------|
| `icon.png`    | Linux / Tray (all platforms) |
| `icon.icns`   | macOS     |
| `icon.ico`    | Windows   |

See `resources/README.md` for generation instructions.
