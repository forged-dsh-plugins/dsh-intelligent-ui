import type { IncomingMessage, ServerResponse } from 'node:http'

export type RouteHandler = (request: IncomingMessage, response: ServerResponse) => void

/** The asset route answers the local page only. */
export function isLoopback(request: IncomingMessage): boolean {
  const address = request.socket?.remoteAddress ?? ''
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

export function sendStatus(response: ServerResponse, status: number, headers: Record<string, string> = {}): void {
  response.writeHead(status, headers)
  response.end()
}

export function readPathname(url: string | undefined, base = 'http://genui.local'): string | null {
  try {
    return new URL(url ?? '/', base).pathname
  } catch {
    return null
  }
}
