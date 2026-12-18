/**
 * Source block: line numbers, optional highlighted lines and per-line notes.
 *
 * Plain blocks (no marks, no notes, default numbering) go to the host
 * `CodeBlock` when one is provided, so syntax highlighting stays
 * consistent with the rest of the app. Blocks that need our own chrome —
 * highlight rows, annotations, hidden numbers — render the built-in listing,
 * and that listing is also the fallback when the host block does not match.
 * Copied text is always the raw source, no line numbers.
 */
import React from 'react'
import { useCopy } from '../../hooks/use-copy'
import { useHostUi } from '../host-ui'
import { markdownLabels, type MarkdownLabels, type Translate } from '../markdown-labels'
import type { GenUiComponent } from '../../protocol/types'

export type CodeComponent = Extract<GenUiComponent, { type: 'code' }>

interface BoundaryProps {
  children: React.ReactNode
  fallback: React.ReactNode
}

interface BoundaryState {
  failed: boolean
}

/** A host block that throws degrades to the built-in listing, not to a hole. */
class CodeBoundary extends React.Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  override componentDidCatch(error: unknown): void {
    console.error('[dsh-genui] host CodeBlock render failed', error)
  }

  override render(): React.ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function PlainListing({ item }: { item: CodeComponent }): React.ReactElement {
  return (
    <div className="dsh-genui-code-body" role="region" aria-label={item.filename ?? '代码块'}>
      {item.lines.map((line, index) => {
        const number = index + 1
        const marked = item.highlight.includes(number)
        return (
          <div key={index} className="dsh-genui-code-line" data-mark={marked ? '' : undefined}>
            {item.lineNumbers ? <span className="dsh-genui-code-ln">{number}</span> : null}
            <span className="dsh-genui-code-src">{line === '' ? '\u00a0' : line}</span>
          </div>
        )
      })}
    </div>
  )
}

export function GenUiCode({ item, t }: { item: CodeComponent; t: Translate | undefined }): React.ReactElement {
  const { CodeBlock } = useHostUi()
  const source = item.lines.join('\n')
  const { copy, copied } = useCopy(source)
  const labels = React.useMemo<MarkdownLabels>(() => markdownLabels(t), [t])

  // Highlight rows and annotations need our own rows; a plain block can sit
  // inside the host renderer and inherit its syntax colours.
  const wantsOwnListing = item.highlight.length > 0 || item.annotations.length > 0 || !item.lineNumbers
  const hostView =
    CodeBlock === undefined || wantsOwnListing ? null : (
      <CodeBoundary fallback={<PlainListing item={item} />}>
        <CodeBlock code={source} language={item.language} labels={labels.code}>
          {source}
        </CodeBlock>
      </CodeBoundary>
    )

  return (
    <div className="dsh-genui-code" data-wrap={item.wrap ? '' : undefined}>
      <div className="dsh-genui-code-head">
        <span className="dsh-genui-code-name">
          {item.filename !== undefined ? item.filename : ''}
          {item.language !== undefined ? <span className="dsh-genui-code-lang">{item.language}</span> : null}
        </span>
        {item.copy ? (
          <button type="button" className="dsh-genui-btn" onClick={copy}>
            {copied ? labels.code.copiedLabel : labels.code.copyLabel}
          </button>
        ) : null}
      </div>
      {hostView !== null ? hostView : <PlainListing item={item} />}
      {item.annotations.length > 0 ? (
        <ul className="dsh-genui-code-notes">
          {item.annotations.map((note, index) => (
            <li key={index}>
              <span className="dsh-genui-code-note-ln">L{note.line}</span>
              {note.text}
            </li>
          ))}
        </ul>
      ) : null}
      {item.truncatedFrom !== undefined ? (
        <div className="dsh-genui-code-truncated">已截断，原文件 {item.truncatedFrom} 行</div>
      ) : null}
    </div>
  )
}
