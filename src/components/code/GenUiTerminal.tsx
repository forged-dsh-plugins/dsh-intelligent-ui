/**
 * Terminal transcript inside a card: command lines carry the prompt, errors
 * take the error colour, notes fade out. No ANSI parsing — colour comes from
 * the line kind the model chose. Copy yields the plain text of every line,
 * without prompts or any of the styling.
 */
import React from 'react'
import { useCopy } from '../../hooks/use-copy'
import type { GenUiComponent } from '../../protocol/types'

export type TerminalComponent = Extract<GenUiComponent, { type: 'terminal' }>

export function GenUiTerminal({ item }: { item: TerminalComponent }): React.ReactElement {
  const { copy, copied } = useCopy(() => item.lines.map(line => line.text).join('\n'))

  return (
    <div className="dsh-genui-terminal">
      <div className="dsh-genui-terminal-head">
        <span className="dsh-genui-terminal-title">{item.title ?? '终端'}</span>
        {item.copy ? (
          <button type="button" className="dsh-genui-btn" onClick={copy}>
            {copied ? '已复制' : '复制'}
          </button>
        ) : null}
      </div>
      <div className="dsh-genui-terminal-body">
        {item.lines.map((line, index) => (
          <div key={index} className="dsh-genui-terminal-line" data-kind={line.kind}>
            {line.kind === 'cmd' ? <span className="dsh-genui-terminal-prompt">{item.prompt}</span> : null}
            <span className="dsh-genui-terminal-text">{line.text === '' ? '\u00a0' : line.text}</span>
          </div>
        ))}
      </div>
      {item.truncatedFrom !== undefined ? (
        <div className="dsh-genui-terminal-truncated">已截断，原有 {item.truncatedFrom} 行</div>
      ) : null}
    </div>
  )
}
