/**
 * Failure card for one diagram block.
 *
 * Used when a block throws during render, or when a drawio fence fails the
 * pre-flight check. It keeps the source reachable and never falls back to a
 * bare code block, so the reader can tell "the check said no" apart from
 * "the renderer broke".
 */
import React from 'react'
import { useCopy } from '../hooks/use-copy'
import { label, type Translate } from './markdown-labels'

export interface BlockErrorProps {
  title: string
  detail?: string
  source: string
  t?: Translate
}

export function BlockError({ title, detail, source, t }: BlockErrorProps): React.ReactElement {
  const { copy, copied } = useCopy(source)

  return (
    <div className="dsh-genui-card">
      <div className="dsh-genui-card-head">
        <span className="dsh-genui-card-title">{title}</span>
        <span className="dsh-genui-card-spacer" />
        <button type="button" className="dsh-genui-btn" onClick={copy}>
          {copied ? label(t, 'copied', '已复制') : label(t, 'copy', '复制源码')}
        </button>
      </div>
      <div className="dsh-genui-card-body">
        {detail !== undefined ? <div className="dsh-genui-error">{detail}</div> : null}
        <pre className="dsh-genui-card-source">
          <code>{source}</code>
        </pre>
      </div>
    </div>
  )
}
