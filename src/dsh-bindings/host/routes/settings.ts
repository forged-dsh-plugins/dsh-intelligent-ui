import type { IncomingMessage, ServerResponse } from 'node:http'
import { isUsageSettings } from '../../../config/settings.js'
import { isLoopback, sendStatus, type RouteHandler } from '../http.js'
import type { SettingsStore } from '../../settings/persistence.js'

function json(response: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(body),
  })
  response.end(body)
}

function sameOrigin(request: IncomingMessage): boolean {
  if (request.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = request.headers.origin
  if (origin === undefined) return true
  try {
    const url = new URL(origin)
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.host === request.headers.host
  } catch {
    return false
  }
}

async function bodyOf(request: IncomingMessage): Promise<string | null> {
  let size = 0
  const chunks: Buffer[] = []
  for await (const raw of request) {
    const chunk = Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
    size += chunk.length
    if (size > 1024) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export function createSettingsHandler(store: SettingsStore): RouteHandler {
  return (request, response) => {
    void (async () => {
      if (!isLoopback(request) || !sameOrigin(request)) return sendStatus(response, 403)
      if (request.method === 'GET') return json(response, 200, { mode: store.get() })
      if (request.method !== 'PUT') return sendStatus(response, 405, { allow: 'GET, PUT' })
      if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
        return json(response, 415, { error: '需要 application/json 请求体' })
      }
      const raw = await bodyOf(request)
      if (raw === null) return json(response, 413, { error: '配置请求过长' })
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        return json(response, 400, { error: '配置必须是 JSON' })
      }
      if (!isUsageSettings(parsed) || Array.isArray(parsed) || Object.keys(parsed).some(key => key !== 'mode')) {
        return json(response, 400, { error: '请选择 active、moderate 或 off' })
      }
      const { mode } = parsed
      await store.set(mode)
      json(response, 200, { mode })
    })().catch(error => {
      console.error('[dsh-genui] settings request failed', error)
      if (!response.headersSent && !response.destroyed)
        json(response, 500, { error: '无法读取或保存全局设置，请稍后重试' })
    })
  }
}
