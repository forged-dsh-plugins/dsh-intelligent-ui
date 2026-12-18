/**
 * Mermaid is loaded on first use from the plugin's own host route instead of
 * riding in the boot bundle: the engine is several megabytes and most replies
 * never need it. The module is fetched once and cached by the browser.
 */
import type mermaid from 'mermaid'
import { rendererUrl } from '../config/endpoints'

export type MermaidApi = typeof mermaid

const MERMAID_URL = rendererUrl('mermaid')

let pending: Promise<MermaidApi> | null = null

/** Dynamic import through a variable URL keeps the bundler from rewriting it. */
const importUrl = new Function('url', 'return import(url)') as (url: string) => Promise<{ default: MermaidApi }>

export function loadMermaid(): Promise<MermaidApi> {
  if (pending === null) {
    pending = importUrl(MERMAID_URL)
      .then(module => module.default)
      .catch((cause: unknown) => {
        pending = null
        throw cause
      })
  }
  return pending
}
