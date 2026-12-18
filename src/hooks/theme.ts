/**
 * Diagram theming.
 *
 * Mermaid does not read CSS variables, so the host's computed colours are
 * sampled once per render pass and handed to the engine as theme variables.
 * Every lookup falls back to a token value that stays readable in both
 * palettes.
 */
import { useEffect, useState } from 'react'

export interface MermaidThemeVariables {
  background: string
  primaryColor: string
  primaryTextColor: string
  primaryBorderColor: string
  secondaryColor: string
  tertiaryColor: string
  lineColor: string
  textColor: string
  mainBkg: string
  nodeBorder: string
  clusterBkg: string
  clusterBorder: string
  titleColor: string
  edgeLabelBackground: string
  fontFamily: string
  fontSize: string
}

function readToken(names: readonly string[], fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const root = getComputedStyle(document.documentElement)
  const body = getComputedStyle(document.body)
  for (const name of names) {
    const rootValue = root.getPropertyValue(name).trim()
    if (rootValue !== '') return rootValue
    const bodyValue = body.getPropertyValue(name).trim()
    if (bodyValue !== '') return bodyValue
  }
  return fallback
}

/** Sample the live theme. Call on every theme revision, not just on mount. */
export function mermaidThemeVariables(dark: boolean): MermaidThemeVariables {
  const text = readToken(['--dsw-alias-label-primary'], dark ? '#e6e6e6' : '#1f2328')
  const muted = readToken(['--dsw-alias-label-secondary'], dark ? '#b3b3b3' : '#4d5560')
  const border = readToken(['--dsw-alias-border-l2'], dark ? '#3a3f45' : '#d0d7de')
  const base = readToken(['--dsw-alias-bg-base'], dark ? '#1b1f23' : '#ffffff')
  const accent = readToken(
    ['--dsw-alias-state-business-primary', '--dsw-alias-label-link'],
    dark ? '#4d9cf0' : '#2563eb',
  )
  const fontFamily = readToken(['--dsw-font-family'], 'inherit')
  return {
    background: 'transparent',
    primaryColor: dark ? '#26313c' : '#eef4ff',
    primaryTextColor: text,
    primaryBorderColor: accent,
    secondaryColor: dark ? '#2b2b33' : '#f3f0ff',
    tertiaryColor: dark ? '#23272c' : '#f6f8fa',
    lineColor: muted,
    textColor: text,
    mainBkg: dark ? '#26313c' : '#eef4ff',
    nodeBorder: accent,
    clusterBkg: dark ? '#1f2429' : '#f6f8fa',
    clusterBorder: border,
    titleColor: text,
    edgeLabelBackground: base,
    fontFamily,
    fontSize: '13px',
  }
}

/**
 * Re-render only when the palette actually flips.
 *
 * The page mutates attributes on <html> while scrolling too, so bumping on
 * every mutation redraws every heavy diagram mid-scroll. Compare the resolved
 * dark/light state instead, coalesced to one check per frame.
 */
export function useThemeRevision(): number {
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof requestAnimationFrame === 'undefined') return
    let dark = isDarkTheme()
    let frame = 0
    const check = (): void => {
      frame = 0
      const next = isDarkTheme()
      if (next !== dark) {
        dark = next
        setRevision(value => value + 1)
      }
    }
    const observer = new MutationObserver(() => {
      if (frame !== 0) return
      frame = requestAnimationFrame(check)
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-ds-dark-theme', 'class', 'style'],
    })
    return () => {
      observer.disconnect()
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [])
  return revision
}

/** Current palette, by the same signal the stylesheets use. */
export function isDarkTheme(): boolean {
  if (typeof document === 'undefined') return false
  if (document.querySelector('[data-ds-dark-theme]')) return true
  try {
    const match = /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(getComputedStyle(document.body).backgroundColor)
    if (match === null) return false
    const r = Number(match[1])
    const g = Number(match[2])
    const b = Number(match[3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110
  } catch {
    return false
  }
}

/** Sparkline-friendly colours for the structured cards. */
export function surfaceTokens(): { border: string; text: string } {
  return {
    border: readToken(['--dsw-alias-border-l2'], '#d0d7de'),
    text: readToken(['--dsw-alias-label-primary'], '#1f2328'),
  }
}
