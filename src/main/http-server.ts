import { createServer, IncomingMessage, ServerResponse, Server } from 'node:http'
import { createReadStream, statSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'
import { normalize as posixNormalize } from 'node:path/posix'
import { networkInterfaces } from 'node:os'

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

/**
 * Serve static files from the project root directory.
 * Browsers clients access the web app via this HTTP server.
 *
 * URL structure:
 *   /          → redirect to /public/
 *   /public/   → serves public/index.html
 *   /src/client/ → serves browser JS modules
 *   /src/shared/ → serves shared JS modules
 */
export function createHTTPServer(port: number, host: string, serveRoot: string): Server {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    let urlPath = (req.url ?? '/').split('?')[0]

    // Prevent directory traversal (posix normalize keeps forward slashes on Windows)
    urlPath = posixNormalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '')

    // Redirect root to /public/
    if (urlPath === '/' || urlPath === '') {
      res.writeHead(302, { Location: '/public/' })
      res.end()
      return
    }

    // Resolve directory requests to index.html
    if (urlPath.endsWith('/')) {
      urlPath += 'index.html'
    }

    const filePath = join(serveRoot, urlPath)

    // Check if file exists
    if (!existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      res.end(`404 Not Found: ${urlPath}`)
      return
    }

    try {
      const stat = statSync(filePath)

      // If it's a directory, redirect to add trailing slash
      if (stat.isDirectory()) {
        res.writeHead(301, { Location: urlPath + '/' })
        res.end()
        return
      }

      const ext = extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream'

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
      })
      createReadStream(filePath).pipe(res)
    } catch (err) {
      console.error(`HTTP error serving ${urlPath}:`, err)
      res.writeHead(500, { 'Content-Type': 'text/plain' })
      res.end('500 Internal Server Error')
    }
  })

  server.listen(port, host, () => {
    console.log(`🌐 HTTP server listening on http://${host}:${port}/public/`)
    console.log(`   Share with LAN clients:`)

    // Print all LAN IP addresses
    const nets = networkInterfaces()
    for (const iface of Object.values(nets)) {
      for (const net of iface ?? []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`     http://${net.address}:${port}/public/`)
        }
      }
    }
  })

  return server
}

/**
 * Get the local IPv4 address for display in the UI
 */
export function getLocalIP(): string {
  const nets = networkInterfaces()
  for (const iface of Object.values(nets)) {
    for (const net of iface ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address
      }
    }
  }
  return 'localhost'
}
