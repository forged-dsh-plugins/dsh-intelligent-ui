/**
 * Lazy-loading Mermaid fence rendering.
 *
 * The engine arrives through the plugin's own host route on first use. The
 * diagram source is model output, so it runs with `securityLevel: 'strict'`
 * and a syntax error keeps the source visible instead of failing the reply.
 * While a fence is still streaming the card re-renders on a short debounce,
 * so a half-written graph never flashes an error.
 */
import React, { useCallback, useMemo, useState } from 'react'
import { useCopy } from '../../hooks/use-copy'
import { label, type Translate } from '../markdown-labels'
import { useMermaid } from '../../hooks/use-mermaid'

export interface MermaidCardProps {
  code: string
  streaming: boolean
  t?: Translate
}

function MermaidCardInner({ code, streaming, t }: MermaidCardProps): React.ReactElement {
  const { svg, error } = useMermaid(code, streaming)
  const [showSource, setShowSource] = useState(false)
  const { copy, copied } = useCopy(code)

  const downloadSvg = useCallback(() => {
    if (svg === null) return
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'diagram.svg'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [svg])

  const pending = svg === null && (streaming || error === null)
  const failed = error !== null && !streaming

  const body = useMemo(() => {
    if (showSource) {
      return (
        <pre className="dsh-genui-card-source">
          <code>{code}</code>
        </pre>
      )
    }
    if (svg !== null) {
      return <div className="dsh-genui-card-body" dangerouslySetInnerHTML={{ __html: svg }} />
    }
    if (failed) {
      return (
        <div className="dsh-genui-card-body">
          <div className="dsh-genui-error">
            {label(t, 'diagram.error', '图没画出来，下面是原始源码')}
            {error !== null ? `：${error}` : ''}
          </div>
          <pre className="dsh-genui-card-source">
            <code>{code}</code>
          </pre>
        </div>
      )
    }
    if (pending) {
      return (
        <div className="dsh-genui-card-body">
          <div className="dsh-genui-pending">{label(t, 'diagram.drawing', '正在画图…')}</div>
        </div>
      )
    }
    return null
  }, [code, error, failed, pending, showSource, svg, t])

  return (
    <div className="dsh-genui-card" data-streaming={streaming || undefined}>
      <div className="dsh-genui-card-head">
        <span className="dsh-genui-card-title">{label(t, 'diagram.title', '图表')}</span>
        <span className="dsh-genui-card-spacer" />
        <button type="button" className="dsh-genui-btn" onClick={() => setShowSource(value => !value)}>
          {showSource ? label(t, 'diagram.showDiagram', '看图表') : label(t, 'diagram.showSource', '看源码')}
        </button>
        {svg !== null ? (
          <button type="button" className="dsh-genui-btn" onClick={downloadSvg}>
            {label(t, 'diagram.download', '存图')}
          </button>
        ) : null}
        <button type="button" className="dsh-genui-btn" onClick={copy}>
          {copied ? label(t, 'copied', '已复制') : label(t, 'copy', '复制')}
        </button>
      </div>
      {body}
    </div>
  )
}

/** Re-render only when this card's own inputs change. */
export const MermaidCard = React.memo(MermaidCardInner)
