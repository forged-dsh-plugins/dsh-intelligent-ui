/**
 * Update pacing for streaming text.
 *
 * A streaming reply arrives as many small deltas, and each one re-renders the
 * whole message. Redrawing at 60 Hz costs far more than the reader can see, so
 * the visible text is refreshed at a fixed cadence instead: the first change
 * shows up immediately, later ones coalesce, and a trailing update always
 * delivers the final value.
 *
 * The scheduler is injectable so the coalescing rules can be tested without a
 * DOM or real timers.
 */
export interface Pacer<T> {
  /** Offer the newest value. Flushes now when the interval has elapsed. */
  push(value: T): void
  /** Emit the latest value immediately, if one is pending. */
  flush(): void
  /** Drop the pending timer without emitting. */
  cancel(): void
  /** The value last handed to `emit`. */
  readonly current: T
}

export interface PacerOptions<T> {
  /** Minimum gap between emissions. Zero emits synchronously. */
  interval: number
  emit: (value: T) => void
  initial: T
  now?: () => number
  setTimeout?: (handler: () => void, ms: number) => unknown
  clearTimeout?: (handle: unknown) => void
}

export function createPacer<T>(options: PacerOptions<T>): Pacer<T> {
  const now = options.now ?? (() => Date.now())
  const schedule = options.setTimeout ?? ((handler, ms) => setTimeout(handler, ms))
  const unschedule =
    options.clearTimeout ??
    (handle => {
      clearTimeout(handle as ReturnType<typeof setTimeout>)
    })
  const interval = Math.max(0, options.interval)

  let value = options.initial
  let emitted = options.initial
  let lastEmit = Number.NEGATIVE_INFINITY
  let handle: unknown = null

  const drop = (): void => {
    if (handle === null) return
    unschedule(handle)
    handle = null
  }

  const emitLatest = (): void => {
    drop()
    if (value === emitted) return
    emitted = value
    lastEmit = now()
    options.emit(value)
  }

  const push = (next: T): void => {
    value = next
    if (interval === 0) {
      emitLatest()
      return
    }
    const wait = interval - (now() - lastEmit)
    if (wait <= 0) {
      emitLatest()
      return
    }
    // A trailing timer is already scheduled; it will pick up this value.
    if (handle !== null) return
    handle = schedule(() => {
      handle = null
      emitLatest()
    }, wait)
  }

  return {
    push,
    flush: emitLatest,
    cancel: drop,
    get current() {
      return emitted
    },
  }
}
