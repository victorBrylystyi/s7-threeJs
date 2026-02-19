import { Tray, Menu, shell, nativeImage, clipboard } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/**
 * System Tray Manager
 * Shows PLC status and quick actions in the OS tray
 */
export class TrayManager {
  private tray: Tray | null = null
  private httpPort: number
  private onShowWindow: () => void
  private onQuit: () => void

  constructor(httpPort: number, onShowWindow: () => void, onQuit: () => void) {
    this.httpPort = httpPort
    this.onShowWindow = onShowWindow
    this.onQuit = onQuit
  }

  create(resourcesDir: string): void {
    // Try to load icon, fall back to empty image if not found
    const iconPath = join(resourcesDir, 'icon.png')
    const icon = existsSync(iconPath)
      ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
      : nativeImage.createEmpty()

    this.tray = new Tray(icon)
    this.tray.setToolTip('S7 PLC Monitor')

    this.updateMenu(false)

    // Single click shows the window
    this.tray.on('click', () => this.onShowWindow())
  }

  /**
   * Update tray menu to reflect current PLC status
   */
  updateMenu(plcConnected: boolean, browserClients = 0): void {
    if (!this.tray) return

    const statusLabel = plcConnected
      ? `🟢 PLC Connected`
      : `🔴 PLC Disconnected`

    const clientsLabel = `👥 Browser clients: ${browserClients}`

    const menu = Menu.buildFromTemplate([
      { label: statusLabel, enabled: false },
      { label: clientsLabel, enabled: false },
      { type: 'separator' },
      {
        label: 'Show Dashboard',
        click: () => this.onShowWindow()
      },
      {
        label: `Open Web App in Browser`,
        click: () => shell.openExternal(`http://localhost:${this.httpPort}/public/`)
      },
      {
        label: `Copy URL`,
        click: () => {
          clipboard.writeText(`http://localhost:${this.httpPort}/public/`)
        }
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => this.onQuit()
      }
    ])

    this.tray.setContextMenu(menu)
  }

  destroy(): void {
    this.tray?.destroy()
    this.tray = null
  }
}
