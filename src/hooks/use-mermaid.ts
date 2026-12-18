import { useEffect, useState } from 'react'
import { loadMermaid, type MermaidApi } from './mermaid-loader'
import { isDarkTheme, mermaidThemeVariables, useThemeRevision } from './theme'

const STREAM_DEBOUNCE_MS = 600
let sequence = 0

function initialize(api: MermaidApi, dark: boolean): void {
  const variables = mermaidThemeVariables(dark)
  api.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    themeVariables: variables,
    fontFamily: variables.fontFamily,
  })
}

/** Both entry points use the same theme, security options and render queue. */
export function useMermaid(code: string, streaming: boolean) {
  const themeRevision = useThemeRevision()
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const dark = isDarkTheme()
    const timer = setTimeout(
      () => {
        void loadMermaid()
          .then(api => {
            if (cancelled) return null
            initialize(api, dark)
            return api.render(`dsh-genui-mermaid-${++sequence}`, code)
          })
          .then(result => {
            if (cancelled || result === null) return
            setSvg(result.svg)
            setError(null)
          })
          .catch((cause: unknown) => {
            if (cancelled) return
            const message = cause instanceof Error ? cause.message : String(cause)
            setError(message.split('\n')[0] ?? message)
          })
      },
      streaming ? STREAM_DEBOUNCE_MS : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [code, streaming, themeRevision])

  return { svg, error }
}
