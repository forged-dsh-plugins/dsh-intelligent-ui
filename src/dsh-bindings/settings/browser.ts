/** Browser transport and the page-wide settings store. */
import { SETTINGS_ENDPOINT } from '../../config/endpoints.js'
import { isUsageSettings } from '../../config/settings.js'
import { createStore, type ChannelLike, type SettingsStore, type SettingsStoreOptions } from './store.js'

export { SETTINGS_ENDPOINT }
export { USAGE_MODES as UI_MODES, isUsageMode as isUiMode, type UsageMode as UiMode } from '../../config/settings.js'
export type { ChannelLike, SettingsSnapshot, SettingsStore } from './store.js'

export interface SettingsStoreDeps extends SettingsStoreOptions {
  fetch: (input: string, init?: RequestInit) => Promise<Response>
  endpoint: string
  timeoutMs?: number
}

const DEFAULT_TIMEOUT = 8000
const CHANNEL_NAME = 'dsh-genui-settings'

export function createSettingsStore(deps: SettingsStoreDeps): SettingsStore {
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT
  return createStore(deps, async (method, mode) => {
    const controller = typeof AbortController === 'undefined' ? null : new AbortController()
    const timer = controller === null ? null : setTimeout(() => controller.abort(), timeoutMs)
    try {
      const init: RequestInit = {
        method,
        cache: 'no-store',
        headers: mode === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json' },
        ...(mode === undefined ? {} : { body: JSON.stringify({ mode }) }),
        ...(controller === null ? {} : { signal: controller.signal }),
      }
      const response = await deps.fetch(deps.endpoint, init)
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const error = typeof payload === 'object' && payload !== null && 'error' in payload ? payload.error : null
        throw new Error(typeof error === 'string' && error !== '' ? error : `服务端返回 ${response.status}`)
      }
      if (!isUsageSettings(payload)) throw new Error('服务端返回的设置无法识别')
      return payload.mode
    } finally {
      if (timer !== null) clearTimeout(timer)
    }
  })
}

function browserActivity(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => undefined
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') callback()
  }
  window.addEventListener('focus', callback)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.removeEventListener('focus', callback)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** Lazy: nothing touches the network until `load` or a mounted view asks. */
export const settingsStore: SettingsStore = createSettingsStore({
  fetch: (input, init) => fetch(input, init),
  endpoint: SETTINGS_ENDPOINT,
  createChannel: () =>
    typeof BroadcastChannel === 'undefined' ? null : (new BroadcastChannel(CHANNEL_NAME) as unknown as ChannelLike),
  subscribeActivity: browserActivity,
})
