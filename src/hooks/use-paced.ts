/**
 * React binding for {@link createPacer}.
 *
 * Streaming text is redrawn on a fixed cadence instead of once per delta. The
 * pacer lives in a ref, every new value is pushed from an effect, and only the
 * paced value reaches state, so a burst of deltas produces at most one render
 * per interval plus one trailing update with the final text.
 */
import { useEffect, useRef, useState } from 'react'
import { createPacer, type Pacer } from './pace'

/** Render budgets for streaming only. Settled content is always immediate. */
export const STREAM_INTERVAL_MS = {
  message: 80,
  file: 80,
  reasoning: 100,
  card: 120,
  drawio: 160,
} as const

export function usePacedValue<T>(value: T, intervalMs: number): T {
  const [shown, setShown] = useState(value)
  const pacerRef = useRef<Pacer<T> | null>(null)

  useEffect(() => {
    if (intervalMs <= 0) return
    if (pacerRef.current !== null) return
    pacerRef.current = createPacer<T>({
      interval: intervalMs,
      initial: value,
      emit: next => setShown(next),
    })
    // The pacer is created after the first paint; nothing is pending yet.
  }, [intervalMs, value])

  useEffect(() => {
    pacerRef.current?.push(value)
  }, [value])

  useEffect(
    () => () => {
      pacerRef.current?.cancel()
      pacerRef.current = null
    },
    [],
  )

  // Unpaced (settled) values bypass the pacer so the final text is never late.
  return intervalMs <= 0 ? value : shown
}
