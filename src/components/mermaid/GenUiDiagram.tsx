/**
 * A Mermaid diagram embedded in a genui card. Same engine, same lazy bundle
 * and same theme redraw as the standalone `mermaid` fence; this block only
 * drops the outer card chrome. A syntax error keeps the source readable and
 * offers a source/diagram toggle instead of failing the card.
 */
import React, { useState } from 'react'
import { useMermaid } from '../../hooks/use-mermaid'
import type { GenUiComponent } from '../../protocol/types'

export type DiagramComponent = Extract<GenUiComponent, { type: 'diagram' }>

export function GenUiDiagram({ item, streaming }: { item: DiagramComponent; streaming: boolean }): React.ReactElement {
  const { svg, error } = useMermaid(item.source, streaming)
  const [showSource, setShowSource] = useState(false)

  return (
    <div className="dsh-genui-diagram">
      <div className="dsh-genui-diagram-head">
        <span className="dsh-genui-diagram-title">{item.title ?? '示意图'}</span>
        <button type="button" className="dsh-genui-btn" onClick={() => setShowSource(value => !value)}>
          {showSource ? '看图表' : '看源码'}
        </button>
      </div>
      {showSource ? (
        <pre className="dsh-genui-diagram-source">
          <code>{item.source}</code>
        </pre>
      ) : error !== null && !streaming ? (
        <div className="dsh-genui-diagram-body">
          <div className="dsh-genui-error">图没画出来：{error}</div>
          <pre className="dsh-genui-diagram-source">
            <code>{item.source}</code>
          </pre>
        </div>
      ) : svg !== null ? (
        <div className="dsh-genui-diagram-body" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <div className="dsh-genui-diagram-body">
          <div className="dsh-genui-pending">正在画图…</div>
        </div>
      )}
    </div>
  )
}
