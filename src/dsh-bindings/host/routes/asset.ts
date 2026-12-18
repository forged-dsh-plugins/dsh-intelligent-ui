import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { BASE_PATH, RENDERER_FILES } from '../../../config/endpoints.js'
import { isLoopback, readPathname, sendStatus, type RouteHandler } from '../http.js'

const FILES: ReadonlySet<string> = new Set(Object.values(RENDERER_FILES))

/**
 * Serve the lazily loaded diagram engine.
 *
 * Exact allowlist only: no directory listing, no traversal, no MIME guessing.
 * Loopback callers only, because this route exists for the local page.
 */
export function createAssetHandler(assetDirectory: string): RouteHandler {
  return (request, response) => {
    if (!isLoopback(request)) return sendStatus(response, 403)
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return sendStatus(response, 405, { allow: 'GET, HEAD' })
    }
    const pathname = readPathname(request.url)
    if (pathname === null) return sendStatus(response, 400)
    if (!pathname.startsWith(`${BASE_PATH}/`)) return sendStatus(response, 404)
    let file: string
    try {
      file = decodeURIComponent(pathname.slice(BASE_PATH.length + 1))
    } catch {
      return sendStatus(response, 400)
    }
    if (!FILES.has(file)) return sendStatus(response, 404)
    const absolute = join(assetDirectory, file)
    stat(absolute)
      .then(info => {
        if (!info.isFile()) return sendStatus(response, 404)
        response.writeHead(200, {
          'content-type': 'text/javascript; charset=utf-8',
          'content-length': info.size,
          'cache-control': 'public, max-age=3600',
        })
        if (request.method === 'HEAD') {
          response.end()
          return
        }
        createReadStream(absolute).pipe(response)
      })
      .catch(() => sendStatus(response, 404))
  }
}
