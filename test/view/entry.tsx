/** Render the file tool view to markup, so its open/closed rule can be checked. */
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FileToolView } from '../../src/dsh-bindings/client/FileToolView'
import { GenUiCard } from '../../src/components/card/GenUiCard'
import { HostUiProvider } from '../../src/components/host-ui'
import { MarkdownText } from './primitives-stub'
export * as tableData from '../../src/components/table/table-data'

export interface RenderFileToolOptions {
  toolName: 'write' | 'edit'
  phase: 'preparing' | 'start' | 'result'
  path: string
  content?: string
  oldString?: string
  newString?: string
  isError?: boolean
}

export function renderFileTool(options: RenderFileToolOptions): string {
  const args = {
    text(key: string): string | undefined {
      if (key === 'file_path') return options.path
      if (key === 'content') return options.content
      if (key === 'old_string') return options.oldString
      if (key === 'new_string') return options.newString
      return undefined
    },
  }
  return renderToStaticMarkup(
    React.createElement(FileToolView, {
      toolName: options.toolName,
      phase: options.phase,
      block: { args, isError: options.isError },
      openFile: () => {},
    }),
  )
}

/** Render one genui fence body through the real card, for view assertions. */
export function renderGenUi(source: string): string {
  return renderToStaticMarkup(
    <HostUiProvider value={{ MarkdownText }}>
      <GenUiCard code={source} streaming={false} />
    </HostUiProvider>,
  )
}
