/**
 * Which file-diff card may keep its body open.
 *
 * A long session accumulates dozens of write and edit cards. When every one of
 * them keeps a 180px diff viewport open, the transcript turns into a wall of
 * scrollback and the page stutters. So exactly one card stays open: the newest
 * call that is still running. Everything else collapses to its header and
 * opens when the reader asks for it.
 *
 * This is intentionally a tiny store outside React: the tool views mount and
 * unmount independently, and they only need to agree on one id.
 */

const running: string[] = []
const listeners = new Set<() => void>()
let active: string | null = null

function publish(): void {
  active = running.length === 0 ? null : (running[running.length - 1] ?? null)
  for (const listener of listeners) listener()
}

export function setToolRunning(id: string, isRunning: boolean): void {
  const index = running.indexOf(id)
  if (isRunning) {
    if (index !== -1) running.splice(index, 1)
    running.push(id)
  } else if (index !== -1) {
    running.splice(index, 1)
  } else {
    return
  }
  publish()
}

export function activeToolId(): string | null {
  return active
}

export function subscribeActiveTool(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
