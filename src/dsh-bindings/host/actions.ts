/**
 * Authorization gate for card-issued prompts.
 *
 * A button in a model-authored card may ask to send a message. The client
 * never decides that alone: it calls this route first, the Host checks the
 * request and writes an audit line, and only then does the client submit the
 * prompt through the normal session API.
 *
 * Loopback only, POST only, bounded body, per-session rate limit.
 */
import { appendFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { MAX_SEND_CHARS } from '../../config/endpoints.js'
import { isLoopback, sendStatus, type RouteHandler } from './http.js'

// A UTF-16 code unit can take six bytes after JSON escaping. The decoded
// message is still bounded separately, including for Chinese table selections.
const MAX_BODY = MAX_SEND_CHARS * 6 + 256
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 12
const SESSION_PATTERN = /^[A-Za-z0-9_-]{4,96}$/

export interface AuthorizeRequest {
  sessionId: string
  text: string
}

export type AuthorizeResult = { ok: true; id: string } | { ok: false; reason: string }

function sendJson(response: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  response.end(body)
}

function readBody(request: IncomingMessage): Promise<string | null> {
  return new Promise(resolve => {
    const chunks: Buffer[] = []
    let size = 0
    let failed = false
    request.on('data', (chunk: Buffer) => {
      if (failed) return
      size += chunk.length
      if (size > MAX_BODY) {
        failed = true
        resolve(null)
        request.destroy()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      if (!failed) resolve(Buffer.concat(chunks).toString('utf8'))
    })
    request.on('error', () => resolve(null))
  })
}

function parseRequest(raw: string): AuthorizeRequest | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null) return null
  const record = parsed as Record<string, unknown>
  const sessionId = record.sessionId
  const text = record.text
  if (typeof sessionId !== 'string' || !SESSION_PATTERN.test(sessionId)) return null
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (trimmed === '' || text.length > MAX_SEND_CHARS) return null
  return { sessionId, text }
}

export function createAuthorizeHandler(logDirectory: string): RouteHandler {
  const bucket = new Map<string, number[]>()

  return (request, response) => {
    if (!isLoopback(request)) return sendStatus(response, 403)
    if (request.method !== 'POST') return sendStatus(response, 405, { allow: 'POST' })
    void readBody(request).then(body => {
      if (body === null) return sendJson(response, 413, { ok: false, reason: '请求体太大' })
      const parsed = parseRequest(body)
      if (parsed === null) return sendJson(response, 400, { ok: false, reason: '请求格式不对' })

      const now = Date.now()
      const recent = (bucket.get(parsed.sessionId) ?? []).filter(time => now - time < WINDOW_MS)
      if (recent.length >= MAX_PER_WINDOW) {
        bucket.set(parsed.sessionId, recent)
        return sendJson(response, 429, { ok: false, reason: '一分钟内点得太频繁了' })
      }
      recent.push(now)
      bucket.set(parsed.sessionId, recent)

      const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      const line = JSON.stringify({
        time: new Date(now).toISOString(),
        id,
        sessionId: parsed.sessionId,
        chars: parsed.text.length,
        // Hash-free preview-free audit: only shape, never content.
      })
      void mkdir(logDirectory, { recursive: true })
        .then(() => appendFile(join(logDirectory, 'genui-actions.jsonl'), `${line}\n`, 'utf8'))
        .catch((error: unknown) => {
          // Audit is best-effort: a broken log directory must not block a local
          // click, but it must not vanish silently either.
          console.error('[dsh-genui] audit write failed', error)
        })
      sendJson(response, 200, { ok: true, id })
    })
  }
}
