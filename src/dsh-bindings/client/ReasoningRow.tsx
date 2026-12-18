/**
 * Reasoning disclosure.
 *
 * Model reasoning arrives wrapped in a private `<signature>` block that the
 * shell never displays. Strip it, show the latest completed paragraph first
 * line as the collapsed summary, and render the full body on expansion.
 */
import React, { useMemo } from 'react'
import {
  DisclosureRow,
  IconThinkOutlineRegular,
  MarkdownText,
  TextShimmer,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { label, type MarkdownLabels, type Translate } from '../../components/markdown-labels'
import type { DisclosureHook, UseDisclosure } from './types'
import { STREAM_INTERVAL_MS, usePacedValue } from '../../hooks/use-paced'

const THINK_ICON = React.createElement(IconThinkOutlineRegular, { size: 14 })

function firstLine(text: string): string {
  const newline = text.indexOf('\n')
  return newline === -1 ? text : text.slice(0, newline)
}

function latestCompletedParagraphFirstLine(text: string): string {
  let summary = ''
  let paragraphStart = 0
  const separator = /\r?\n(?:[\t ]*\r?\n)+/g
  for (;;) {
    const nextParagraph = separator.exec(text)
    const paragraphEnd = nextParagraph === null ? text.length : nextParagraph.index + nextParagraph[0].indexOf('\n')
    const newline = text.indexOf('\n', paragraphStart)
    if (newline !== -1 && newline <= paragraphEnd) {
      const candidate = text.slice(paragraphStart, newline).trim()
      if (candidate !== '') summary = candidate
    }
    if (nextParagraph === null) return summary
    paragraphStart = nextParagraph.index + nextParagraph[0].length
  }
}

const SIGNATURE_OPEN = '<signature>'
const SIGNATURE_CLOSE = '</signature>'

/** Drop the model's private signature block; a lone signature shows nothing. */
export function reasoningText(text: string): string {
  if (typeof text !== 'string' || text[0] !== '<') return typeof text === 'string' ? text : ''
  if (SIGNATURE_OPEN.startsWith(text)) return ''
  if (!text.startsWith(SIGNATURE_OPEN)) return text
  const end = text.indexOf(SIGNATURE_CLOSE, SIGNATURE_OPEN.length)
  if (end === -1) return ''
  let start = end + SIGNATURE_CLOSE.length
  while (start < text.length) {
    if (text[start] === '\n') start += 1
    else if (text[start] === '\r' && text[start + 1] === '\n') start += 2
    else break
  }
  return text.slice(start)
}

export interface ReasoningRowProps {
  text: string
  running: boolean
  useDisclosure?: UseDisclosure
  labels: MarkdownLabels
  t?: Translate
}

const alwaysOpen: DisclosureHook = { expanded: true, setExpanded: () => {}, toggle: () => {} }

export function ReasoningRow({ useDisclosure, ...props }: ReasoningRowProps): React.ReactElement {
  return typeof useDisclosure === 'function' ? (
    <CollapsibleReasoning {...props} useDisclosure={useDisclosure} />
  ) : (
    <ReasoningContent {...props} disclosure={alwaysOpen} />
  )
}

function CollapsibleReasoning({ useDisclosure, ...props }: ReasoningRowProps & { useDisclosure: UseDisclosure }) {
  const disclosure = useDisclosure()
  return <ReasoningContent {...props} disclosure={disclosure} />
}

function ReasoningContent({
  text: incoming,
  running,
  labels,
  t,
  disclosure,
}: Omit<ReasoningRowProps, 'useDisclosure'> & { disclosure: DisclosureHook }): React.ReactElement | null {
  // Thinking streams token by token; re-parsing the whole body per token is
  // wasted work the reader never sees.
  const rawText = usePacedValue(incoming, running ? STREAM_INTERVAL_MS.reasoning : 0)
  const text = useMemo(() => reasoningText(rawText), [rawText])
  const summary = useMemo(() => {
    const line = running ? latestCompletedParagraphFirstLine(text) : firstLine(text)
    return line.replaceAll('**', '')
  }, [running, text])
  const collapsed = useMemo(
    () => (
      <>
        <span className="dsh-genui-sep" aria-hidden />
        <span className="dsh-genui-summary">
          <span className="dsh-genui-summary-text">
            <TextShimmer>{summary}</TextShimmer>
          </span>
        </span>
      </>
    ),
    [summary],
  )
  if (text.trim() === '') return null
  return (
    <div
      className="dsh-genui-reasoning"
      data-state={running ? 'running' : 'ok'}
      data-expanded={disclosure.expanded || undefined}
    >
      <DisclosureRow
        icon={THINK_ICON}
        title={label(t, 'message.think', 'Think')}
        running={running}
        open={disclosure.expanded}
        expandable
        expandOnRowClick
        onToggle={disclosure.toggle}
        collapsedContent={disclosure.expanded || summary === '' ? undefined : collapsed}
      >
        {disclosure.expanded ? (
          <div className="dsh-genui-think-body">
            <MarkdownText text={text} streaming={running} labels={labels} variant="compact" />
          </div>
        ) : null}
      </DisclosureRow>
    </div>
  )
}
