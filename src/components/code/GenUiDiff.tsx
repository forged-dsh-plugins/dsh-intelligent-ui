/**
 * Unified-diff block. Hunks come from the model already split; this file
 * only renders them, reusing the file-card diff colours so both surfaces
 * read the same. Line numbers appear when the hunk header parses, and copy
 * rebuilds a unified patch from the stored lines.
 */
import React from 'react'
import { useCopy } from '../../hooks/use-copy'
import type { GenUiComponent } from '../../protocol/types'

export type DiffComponent = Extract<GenUiComponent, { type: 'diff' }>

function parseHunkHeader(header: string | undefined): { oldStart: number; newStart: number } | null {
  if (header === undefined) return null
  const match = /^@@+\s*-(\d+)(?:,\d+)?\s*\+(\d+)(?:,\d+)?\s*@@/.exec(header.trim())
  if (match === null) return null
  return { oldStart: Number(match[1]), newStart: Number(match[2]) }
}

function unifiedText(item: DiffComponent): string {
  const chunks: string[] = []
  if (item.filename !== undefined) {
    chunks.push(`--- a/${item.filename}`, `+++ b/${item.filename}`)
  }
  for (const hunk of item.hunks) {
    if (hunk.header !== undefined) chunks.push(hunk.header)
    for (const line of hunk.lines) {
      const prefix = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '
      chunks.push(prefix + line.text)
    }
  }
  return chunks.join('\n')
}

/** The file-card diff stylesheet names these kinds `add`/`remove`/`context`. */
function rowClass(kind: 'add' | 'del' | 'ctx'): string {
  if (kind === 'add') return 'dsh-genui-diff-add'
  if (kind === 'del') return 'dsh-genui-diff-remove'
  return 'dsh-genui-diff-context'
}

export function GenUiDiff({ item }: { item: DiffComponent }): React.ReactElement {
  const { copy, copied } = useCopy(() => unifiedText(item))

  let added = 0
  let removed = 0
  for (const hunk of item.hunks) {
    for (const line of hunk.lines) {
      if (line.kind === 'add') added += 1
      else if (line.kind === 'del') removed += 1
    }
  }

  return (
    <div className="dsh-genui-diffcard">
      <div className="dsh-genui-diffcard-head">
        <span className="dsh-genui-code-name">
          {item.filename !== undefined ? item.filename : ''}
          <span className="dsh-genui-diff-stats">
            {added > 0 ? <span className="dsh-genui-diff-add">+{added}</span> : null}
            {removed > 0 ? <span className="dsh-genui-diff-del">−{removed}</span> : null}
          </span>
        </span>
        {item.copy ? (
          <button type="button" className="dsh-genui-btn" onClick={copy}>
            {copied ? '已复制' : '复制'}
          </button>
        ) : null}
      </div>
      {item.hunks.map((hunk, hunkIndex) => {
        const start = parseHunkHeader(hunk.header)
        let oldLine = start?.oldStart ?? 0
        let newLine = start?.newStart ?? 0
        return (
          <div key={hunkIndex} className="dsh-genui-diffcard-hunk">
            {hunk.header !== undefined ? <div className="dsh-genui-diffcard-hunkhead">{hunk.header}</div> : null}
            {hunk.lines.map((line, lineIndex) => {
              const oldNo = line.kind === 'add' ? '' : String(oldLine++)
              const newNo = line.kind === 'del' ? '' : String(newLine++)
              return (
                <div key={lineIndex} className={`dsh-genui-diff-line ${rowClass(line.kind)}`}>
                  {start !== null ? (
                    <span className="dsh-genui-diffcard-ln" aria-hidden>
                      {oldNo || '·'}
                      {'\u00a0'}
                      {newNo || '·'}
                    </span>
                  ) : null}
                  <span className="dsh-genui-diff-sign" aria-hidden>
                    {line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ' '}
                  </span>
                  <span className="dsh-genui-diff-text">{line.text}</span>
                </div>
              )
            })}
          </div>
        )
      })}
      {item.truncatedFrom !== undefined ? (
        <div className="dsh-genui-diffcard-truncated">已截断，原有 {item.truncatedFrom} 行</div>
      ) : null}
    </div>
  )
}
