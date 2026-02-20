import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { Server } from './server.js'
import { TrayManager } from './tray.js'

// ─── Globals ──────────────────────────────────────────────────────────────────

let mainWindow: BrowserWindow | null = null
let server: Server | null = null
let tray: TrayManager | null = null

// Resolved once app is ready (isPackaged is stable after app init)
let APP_ROOT = join(__dirname, '../..')
const RESOURCES_DIR = join(__dirname, '../../resources')

// ─── Window ───────────────────────────────────────────────────────────────────

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 920,
    height: 600,
    minWidth: 720,
    minHeight: 480,
    title: 'S7 PLC Monitor',
    backgroundColor: '#0f172a',
    icon: join(RESOURCES_DIR, 'icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  // Hide menu bar — this is a tool, not a browser
  mainWindow.setMenuBarVisibility(false)

  if (process.env['ELECTRON_RENDERER_URL']) {
    // Development: Vite dev server
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    // Production: load built file
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Pass window reference to server for IPC
  if (server) server.setMainWindow(mainWindow)

  // Minimise to tray instead of closing
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// ─── Tray ─────────────────────────────────────────────────────────────────────

function createTray(httpPort: number): void {
  tray = new TrayManager(
    httpPort,
    () => {
      if (!mainWindow) createWindow()
      else mainWindow.show()
    },
    () => quit()
  )

  tray.create(RESOURCES_DIR)
}

// ─── Visualization Window ─────────────────────────────────────────────────────

function createVisualizationWindow(path: 'webgl' | 'webgpu' | '2d'): void {
  const labels: Record<string, string> = {
    '2d': '2D Canvas',
    webgl: 'WebGL 3D',
    webgpu: 'WebGPU 3D',
  }

  const port = server?.httpPort ?? 3000
  const url = `http://localhost:${port}/public/${path}/`

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 640,
    minHeight: 480,
    title: `S7 — ${labels[path] ?? path}`,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  win.setMenuBarVisibility(false)
  win.loadURL(url)
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

function registerIPC(): void {
  // Renderer requests current status snapshot
  ipcMain.handle('server:getStatus', () => server?.getStatus() ?? null)

  // Renderer asks to open web app in default browser
  ipcMain.on('server:openBrowser', (_, url: string) => {
    shell.openExternal(url)
  })

  // Renderer asks to open a visualisation inside Electron
  ipcMain.on('server:openViz', (_, path: 'webgl' | 'webgpu' | '2d') => {
    createVisualizationWindow(path)
  })

  // Renderer sends new PLC host/port — reconnect
  ipcMain.handle('plc:connect', async (_, host: string, port: number) => {
    await server?.reconnectToHost(host, port)
  })

  // Renderer requests manual disconnect
  ipcMain.handle('plc:disconnect', async () => {
    await server?.disconnectFromPLC()
  })
}

// ─── App Lifecycle ─────────────────────────────────────────────────────────────

async function quit(): Promise<void> {
  app.isQuitting = true
  await server?.stop()
  tray?.destroy()
  app.quit()
}

app.whenReady().then(async () => {
  // Resolve serve root: extraResources in packaged app, project root in dev
  APP_ROOT = app.isPackaged ? join(process.resourcesPath) : join(__dirname, '../..')

  // Set dock icon on macOS in dev mode (packaged uses the .icns from electron-builder)
  if (process.platform === 'darwin' && !app.isPackaged) {
    app.dock.setIcon(join(RESOURCES_DIR, 'icon.png'))
  }

  // Start PLC + WebSocket + HTTP server
  server = new Server(
    undefined, // plcConfig — uses defaults from constants
    undefined, // wsConfig
    undefined, // pollConfig
    undefined, // httpConfig
    APP_ROOT
  )
  await server.start()

  registerIPC()
  createWindow()
  createTray(3000)

  // Update tray every 2 seconds with current PLC/client status
  setInterval(() => {
    const status = server?.getStatus()
    if (status) {
      tray?.updateMenu(status.plcConnected, status.connectedBrowserClients)
    }
  }, 2000)

  app.on('activate', () => {
    // macOS: re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
    else mainWindow?.show()
  })
})

app.on('window-all-closed', () => {
  // On macOS keep the process alive (standard behaviour)
  if (process.platform !== 'darwin') {
    // On Windows/Linux: minimise to tray, don't quit
    // (actual quit is via tray menu only)
  }
})

app.on('before-quit', async (event) => {
  if (!app.isQuitting) {
    event.preventDefault()
    await quit()
  }
})

// Augment Electron's App type to allow a custom flag
declare module 'electron' {
  interface App {
    isQuitting: boolean
  }
}

app.isQuitting = false
