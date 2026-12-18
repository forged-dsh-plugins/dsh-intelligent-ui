/**
 * KaTeX is loaded on first use from the plugin's own host route, mirroring
 * the Mermaid loader: the engine plus its fonts are megabytes and most
 * replies never contain a formula. The stylesheet is injected once, with the
 * fonts already inlined as data URLs.
 */
import type katex from 'katex'
import { rendererUrl } from '../../config/endpoints'

export type KatexApi = typeof katex

const KATEX_URL = rendererUrl('katex')

let pending: Promise<KatexApi> | null = null

/** Dynamic import through a variable URL keeps the bundler from rewriting it. */
const importUrl = new Function('url', 'return import(url)') as (
  url: string,
) => Promise<{ default: KatexApi; stylesheet: string }>

export function loadKatex(): Promise<KatexApi> {
  if (pending === null) {
    pending = importUrl(KATEX_URL)
      .then(module => {
        if (typeof document !== 'undefined' && !document.querySelector('style[data-dsh-genui-katex]')) {
          const style = document.createElement('style')
          style.setAttribute('data-dsh-genui-katex', '')
          style.textContent = module.stylesheet
          document.head.appendChild(style)
        }
        return module.default
      })
      .catch((cause: unknown) => {
        pending = null
        throw cause
      })
  }
  return pending
}
