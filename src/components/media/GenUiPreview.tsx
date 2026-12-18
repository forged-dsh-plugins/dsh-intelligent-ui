/**
 * Sandboxed HTML/CSS preview.
 *
 * The model's markup never touches the page DOM: it goes into an iframe via
 * `srcDoc` with the `sandbox` attribute. Scripts (when the block asks for an
 * interactive preview) run inside an opaque origin — no same-origin access,
 * no cookies, no storage, no parent window — so a hostile or broken preview
 * fails alone inside its frame. `allow-popups` is deliberately absent: a
 * preview has no business opening windows.
 */
import React, { useState } from 'react'
import type { GenUiComponent } from '../../protocol/types'

export type PreviewComponent = Extract<GenUiComponent, { type: 'preview' }>

export function GenUiPreview({ item }: { item: PreviewComponent }): React.ReactElement {
  const [showSource, setShowSource] = useState(false)
  return (
    <div className="dsh-genui-preview">
      <div className="dsh-genui-preview-head">
        <span className="dsh-genui-preview-title">{item.title ?? '预览'}</span>
        <span className="dsh-genui-preview-spacer" />
        <button type="button" className="dsh-genui-btn" onClick={() => setShowSource(value => !value)}>
          {showSource ? '看预览' : '看源码'}
        </button>
      </div>
      {showSource ? (
        <pre className="dsh-genui-preview-source">
          <code>{item.source}</code>
        </pre>
      ) : (
        <iframe
          className="dsh-genui-preview-frame"
          style={{ height: item.height }}
          sandbox={item.interactive ? 'allow-scripts' : ''}
          srcDoc={item.source}
          title={item.title ?? '预览'}
          loading="lazy"
        />
      )}
      {item.clampedHeight !== undefined ? (
        <div className="dsh-genui-preview-note">
          高度 {item.clampedHeight.from} 超出范围，已调整为 {item.clampedHeight.to}
        </div>
      ) : null}
    </div>
  )
}
