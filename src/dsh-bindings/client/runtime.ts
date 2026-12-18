/**
 * Client runtime hand-off.
 *
 * The renderer components live outside the plugin's apply closure, so the
 * services they need are parked here once at registration time.
 */
import { AUTHORIZE_ENDPOINT } from '../../config/endpoints'

export interface SessionPromptFace {
  prompt(content: ReadonlyArray<{ type: 'text'; text: string }>, mode: 'queue' | 'steer'): Promise<unknown>
}

export interface SessionReferenceFace {
  readonly binding: { readonly session: SessionPromptFace }
}

export interface SessionsService {
  using<T>(
    target: string,
    options: { source: string; signal?: AbortSignal },
    operation: (reference: SessionReferenceFace) => T | Promise<T>,
  ): Promise<T>
}

export interface Runtime {
  readonly sessions: SessionsService
}

let runtime: Runtime | null = null

/** Called once from the plugin's apply. */
export function setRuntime(value: Runtime): void {
  runtime = value
}

/**
 * Ask the Host to authorize one card-issued prompt. The Host is the one that
 * decides (rate limit, shape, audit); the client only follows the answer.
 */
export async function authorizePrompt(sessionId: string, text: string): Promise<void> {
  const response = await fetch(AUTHORIZE_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId, text }),
  })
  const payload = (await response.json().catch(() => null)) as { ok?: boolean; reason?: string } | null
  if (response.ok && payload?.ok === true) return
  throw new Error(payload?.reason ?? `授权没通过（${response.status}）`)
}

export async function sendPrompt(sessionId: string, text: string): Promise<void> {
  if (runtime === null) throw new Error('genui runtime is not ready')
  await authorizePrompt(sessionId, text)
  // Audit trail without copying user-visible content into logs.
  try {
    console.info('[dsh-genui] card prompt', { sessionId, chars: text.length })
  } catch {
    /* no console in some hosts */
  }
  await runtime.sessions.using(sessionId, { source: 'dsh-genui' }, reference =>
    reference.binding.session.prompt([{ type: 'text', text }], 'queue'),
  )
}

export function runtimeReady(): boolean {
  return runtime !== null
}
