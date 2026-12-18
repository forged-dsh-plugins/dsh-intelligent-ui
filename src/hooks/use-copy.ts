import { useCallback, useEffect, useRef, useState } from 'react'

/** A successful clipboard write is the only reason to show a copied state. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Clipboard access can be missing or denied by browser policy.
    return false
  }
}

export function useCopy(source: string | (() => string)) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const revision = useRef(0)

  useEffect(
    () => () => {
      revision.current += 1
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const copy = useCallback(() => {
    const request = ++revision.current
    void copyText(typeof source === 'function' ? source() : source).then(ok => {
      if (request !== revision.current) return
      if (timer.current !== null) clearTimeout(timer.current)
      setCopied(ok)
      if (ok) timer.current = setTimeout(() => setCopied(false), 1000)
    })
  }, [source])

  return { copy, copied }
}
