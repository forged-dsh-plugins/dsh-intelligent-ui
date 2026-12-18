/**
 * Global usage preference, as the page sees it.
 *
 * The Host owns the value (one setting for every session). This module keeps a
 * client-side mirror so any number of mounted buttons share one fetch, one
 * write queue and one error state.
 *
 * Ordering rules, because several things can race:
 * - Only one PUT is in flight. A newer choice made meanwhile replaces the
 *   queued one, so a quick A -> B -> C sequence sends at most A and C.
 * - A GET that started before a write began, or that lands while a write is
 *   pending, is discarded; the write response is the newer truth.
 * - A failed write rolls the display back to the last confirmed value and
 *   refetches once to resync.
 * - A failed refresh after the first success keeps the old value silently.
 */
import { isUsageSettings, type UsageMode } from '../../config/settings.js'

export interface SettingsSnapshot {
  /** idle: nothing asked yet. loading: first fetch. ready: value known. error: first fetch failed. */
  readonly load: 'idle' | 'loading' | 'ready' | 'error'
  /** Value to show: the pending choice if any, else the confirmed one. */
  readonly mode: UsageMode | null
  /** A write is in flight or queued. */
  readonly saving: boolean
  readonly loadError: string | null
  readonly saveError: string | null
}

export interface ChannelLike {
  postMessage(message: unknown): void
  close(): void
  onmessage: ((event: { data: unknown }) => void) | null
}

export interface SettingsStoreOptions {
  /** Optional cross-tab hint channel. Failure to create one is not an error. */
  createChannel?: () => ChannelLike | null
  /** Called while at least one view is mounted; returns the unsubscribe. Fires on tab focus or visibility. */
  subscribeActivity?: (callback: () => void) => () => void
  /** Minimum gap between automatic refreshes triggered by focus. */
  refreshGapMs?: number
  now?: () => number
}

export interface SettingsStore {
  getSnapshot(): SettingsSnapshot
  subscribe(listener: () => void): () => void
  /** Fetch the stored value. Concurrent calls share one request. */
  load(): Promise<void>
  /** Refetch unless a write is pending or one ran very recently (unless forced). */
  refresh(force?: boolean): Promise<void>
  setMode(mode: UsageMode): void
  /** Mark a view as mounted: opens the cross-tab channel and activity listeners. Returns the release. */
  retain(): () => void
}

const DEFAULT_GAP = 1500

function describe(error: unknown, fallback: string): string {
  if (error instanceof Error && error.name === 'AbortError') return '请求超时'
  if (error instanceof Error && error.message !== '') return error.message
  return fallback
}

export function createStore(
  deps: SettingsStoreOptions,
  request: (method: 'GET' | 'PUT', mode?: UsageMode) => Promise<UsageMode>,
): SettingsStore {
  const refreshGap = deps.refreshGapMs ?? DEFAULT_GAP
  const now = deps.now ?? (() => Date.now())

  let confirmed: UsageMode | null = null
  let desired: UsageMode | null = null
  let writing = false
  let loadState: SettingsSnapshot['load'] = 'idle'
  let loadError: string | null = null
  let saveError: string | null = null
  let loadFlight: Promise<void> | null = null
  let epoch = 0
  let lastLoadAt = Number.NEGATIVE_INFINITY

  const listeners = new Set<() => void>()
  let snapshot: SettingsSnapshot = compute()

  function compute(): SettingsSnapshot {
    return {
      load: loadState,
      mode: desired ?? confirmed,
      saving: writing || desired !== null,
      loadError,
      saveError,
    }
  }

  function emit(): void {
    const next = compute()
    const prev = snapshot
    if (
      prev.load === next.load &&
      prev.mode === next.mode &&
      prev.saving === next.saving &&
      prev.loadError === next.loadError &&
      prev.saveError === next.saveError
    ) {
      return
    }
    snapshot = next
    for (const listener of [...listeners]) listener()
  }

  function load(): Promise<void> {
    if (loadFlight !== null) return loadFlight
    const startEpoch = epoch
    lastLoadAt = now()
    if (confirmed === null) {
      loadState = 'loading'
      loadError = null
      emit()
    }
    const flight = (async () => {
      try {
        const mode = await request('GET')
        // A write began or is pending: its response is the newer truth.
        if (epoch !== startEpoch || writing || desired !== null) return
        confirmed = mode
        loadState = 'ready'
        loadError = null
      } catch (error) {
        if (confirmed === null) {
          loadState = 'error'
          loadError = describe(error, '读取设置失败')
        }
      } finally {
        loadFlight = null
        emit()
      }
    })()
    loadFlight = flight
    return flight
  }

  function refresh(force = false): Promise<void> {
    if (writing || desired !== null) return Promise.resolve()
    if (!force && now() - lastLoadAt < refreshGap) return Promise.resolve()
    return load()
  }

  async function pump(): Promise<void> {
    if (writing) return
    writing = true
    let failed = false
    try {
      while (desired !== null) {
        const target: UsageMode = desired
        if (target === confirmed) {
          desired = null
          break
        }
        epoch += 1
        emit()
        try {
          const saved = await request('PUT', target)
          confirmed = saved
          loadState = 'ready'
          if (desired === target) desired = null
          saveError = null
          announce(saved)
        } catch (error) {
          // Drop everything queued: the user's picture of the setting must go back to what is stored.
          desired = null
          failed = true
          saveError = describe(error, '保存失败')
        }
        emit()
      }
    } finally {
      writing = false
      emit()
    }
    if (failed) void load()
  }

  function setMode(mode: UsageMode): void {
    if (loadState !== 'ready') return
    if ((desired ?? confirmed) === mode) return
    desired = mode
    saveError = null
    emit()
    void pump()
  }

  // ---- cross-tab hint ----
  let channel: ChannelLike | null = null
  let retained = 0
  let stopActivity: (() => void) | null = null

  function announce(mode: UsageMode): void {
    try {
      channel?.postMessage({ mode })
    } catch {
      /* closed channel: other tabs refresh on focus anyway */
    }
  }

  /**
   * Another tab says it saved. The message is only a hint: the stored value is
   * fetched again, and any GET already in flight (it may predate that save) is
   * invalidated by the epoch bump and followed by a fresh one.
   */
  function onChannelMessage(event: { data: unknown }): void {
    if (!isUsageSettings(event.data)) return
    if (writing || desired !== null) return
    epoch += 1
    const previous = loadFlight
    void (previous ?? Promise.resolve()).then(() => {
      if (writing || desired !== null) return
      return load()
    })
  }

  function retain(): () => void {
    retained += 1
    if (retained === 1) {
      try {
        channel = deps.createChannel?.() ?? null
      } catch {
        channel = null
      }
      if (channel !== null) channel.onmessage = onChannelMessage
      stopActivity = deps.subscribeActivity?.(() => void refresh()) ?? null
    }
    let released = false
    return () => {
      if (released) return
      released = true
      retained -= 1
      if (retained === 0) {
        stopActivity?.()
        stopActivity = null
        if (channel !== null) {
          channel.onmessage = null
          try {
            channel.close()
          } catch {
            /* already closed */
          }
          channel = null
        }
      }
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    load,
    refresh,
    setMode,
    retain,
  }
}
