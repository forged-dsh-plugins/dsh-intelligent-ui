import React, { createContext, useContext } from 'react'
import type { MarkdownLabels } from './markdown-labels'

/** Optional renderers supplied by the embedding application. */
export interface HostUi {
  MarkdownText?: React.ComponentType<{
    text: string
    labels: MarkdownLabels
    variant?: 'body' | 'compact'
    omitHtml?: boolean
  }>
  CodeBlock?: React.ComponentType<{
    code?: string
    language?: string
    labels?: MarkdownLabels['code']
    children?: string
  }>
}

const HostUiContext = createContext<HostUi>({})

export const HostUiProvider = HostUiContext.Provider

/** Keep standalone cards readable without interpreting model-authored HTML. */
function PlainText({ text }: { text: string }): React.ReactElement {
  return <span style={{ whiteSpace: 'pre-wrap' }}>{text}</span>
}

export function useHostUi() {
  const { MarkdownText = PlainText, CodeBlock } = useContext(HostUiContext)
  return { MarkdownText, CodeBlock }
}
