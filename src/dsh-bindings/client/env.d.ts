/**
 * Declarations for the platform modules the page provides at runtime.
 *
 * The bundle marks these as `external`, so they resolve through
 * `window.__ModuleLoader__`'s module table rather than node_modules. Only the
 * surface this plugin touches is declared.
 */
declare module '*?inline' {
  const css: string
  export default css
}

declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType, ReactNode } from 'react'

  export interface CodeLabels {
    copyLabel: string
    copiedLabel: string
    toolbarLabels: { codeLabel: string; wrapLabel: string; unwrapLabel: string }
  }

  export interface Labels {
    code: CodeLabels
    footnotes: string
  }

  export const MarkdownText: ComponentType<{
    text: string
    streaming?: boolean
    labels: Labels
    variant?: 'body' | 'compact'
    omitHtml?: boolean
    textInteractionSource?: boolean
  }>

  /**
   * Host code renderer. Props are declared loosely on purpose: the module
   * table is only available in the browser, and the plugin degrades to its
   * own monospace listing when this export or its props do not match.
   */
  export const CodeBlock: ComponentType<{
    code?: string
    language?: string
    labels?: CodeLabels
    children?: string
  }>

  export const DisclosureRow: ComponentType<{
    icon?: ReactNode
    title: string
    running?: boolean
    open?: boolean
    expandable?: boolean
    expandOnRowClick?: boolean
    onToggle?: () => void
    collapsedContent?: ReactNode
    children?: ReactNode
  }>

  export const TextShimmer: ComponentType<{ children?: ReactNode }>

  export const IconThinkOutlineRegular: ComponentType<{ size?: number }>

  export const JsonBlock: ComponentType<{
    label: string
    payload: unknown
    truncatedLabel: (total: number) => string
  }>
}
