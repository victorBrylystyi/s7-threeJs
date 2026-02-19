import { contextBridge, ipcRenderer } from 'electron'
import type { ServerStatus } from '../main/shared/types.js'

/**
 * Preload script — safely exposes main process IPC to the renderer.
 * The renderer accesses this via window.electronAPI.
 */
const electronAPI = {
  /** Subscribe to periodic server status updates pushed from main process */
  onStatus: (callback: (status: ServerStatus) => void) => {
    ipcRenderer.on('server:status', (_, status: ServerStatus) => callback(status))
  },

  /** Request current status snapshot (one-time) */
  getStatus: (): Promise<ServerStatus | null> => ipcRenderer.invoke('server:getStatus'),

  /** Tell main to open the web app URL in the system browser */
  openBrowser: (url: string): void => {
    ipcRenderer.send('server:openBrowser', url)
  },

  /** Open a visualisation page in a new Electron window */
  openVisualization: (path: 'webgl' | 'webgpu' | '2d'): void => {
    ipcRenderer.send('server:openViz', path)
  },

  /** Connect (or reconnect) to the given PLC host */
  connectPLC: (host: string, port: number): Promise<void> =>
    ipcRenderer.invoke('plc:connect', host, port),

  /** Manually disconnect from PLC (disables auto-reconnect until next connect) */
  disconnectPLC: (): Promise<void> => ipcRenderer.invoke('plc:disconnect'),
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

export type ElectronAPI = typeof electronAPI
