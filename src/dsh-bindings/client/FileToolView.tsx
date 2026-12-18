/**
 * File write/edit tool view.
 *
 * Replaces the generic tool row for `write` and `edit`: the card appears as
 * soon as the call starts, the content grows while the model is still writing
 * the arguments, and a settled edit shows a real line diff. Expansion is the
 * reader's choice; the collapsed form keeps the header and a few lines.
 */
import React, { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { activeToolId, setToolRunning, subscribeActiveTool } from './active-tool'
import { compactDiff, diffLines, diffStats } from './diff'
import { STREAM_INTERVAL_MS, usePacedValue } from '../../hooks/use-paced'

export interface ToolArgsReader {
  text(key: string): string | undefined
  complete?(key: string): boolean
}

export interface FileToolViewProps {
  toolName: string
  phase: 'preparing' | 'start' | 'result'
  block: {
    args?: ToolArgsReader | undefined
    isError?: boolean | undefined
    content?: readonly { type?: string; text?: string }[] | undefined
  }
  openFile?: ((path: string) => void) | undefined
}

const COLLAPSED_LINES = 10
const MAX_RENDER_LINES = 400

function baseName(path: string): string {
  const parts = path.split(/[\\/]/u)
  return parts[parts.length - 1] ?? path
}

function dirName(path: string): string {
  const index = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return index <= 0 ? '' : path.slice(0, index)
}

function FileToolViewInner({ toolName, phase, block, openFile }: FileToolViewProps): React.ReactElement {
  const instanceId = useId()
  /** null means "follow the rule": open only while this is the live call. */
  const [choice, setChoice] = useState<boolean | null>(null)
  const liveId = useSyncExternalStore(subscribeActiveTool, activeToolId, activeToolId)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  /** Follow the newest line only while the reader has not scrolled away. */
  const stickRef = useRef(true)
  const args = block.args
  const path = args?.text('file_path') ?? ''
  const settled = phase === 'result'
  const failed = settled && block.isError === true
  // Argument text arrives in many small deltas. Diffing and rebuilding the row
  // list on every one of them is what made a long write feel frozen, so the
  // running card follows a paced copy and the settled card reads the real one.
  const pace = settled ? 0 : STREAM_INTERVAL_MS.file
  const content = usePacedValue(args?.text('content') ?? '', pace)
  const before = usePacedValue(args?.text('old_string') ?? '', pace)
  const after = usePacedValue(args?.text('new_string') ?? '', pace)

  const lines = useMemo(() => {
    if (toolName === 'edit') {
      if (before === '' && after === '') return []
      return diffLines(before, after)
    }
    if (content === '') return []
    return content
      .split('\n')
      .filter((_, index, all) => !(index === all.length - 1 && all[index] === ''))
      .map(text => ({ kind: 'add' as const, text }))
  }, [after, before, content, toolName])

  const stats = useMemo(() => diffStats(lines), [lines])
  const shown = useMemo(() => {
    const compacted = toolName === 'edit' ? compactDiff(lines) : lines.map(line => line)
    return compacted.slice(0, MAX_RENDER_LINES)
  }, [lines, toolName])
  const running = phase !== 'result'
  // Before the effect below claims the slot there is no live id yet, so a
  // running card opens straight away instead of flashing collapsed first.
  const autoOpen = running && (liveId === instanceId || liveId === null)
  const expanded = choice ?? autoOpen

  // Claim the open slot while this call runs, hand it back when it settles.
  // Parallel calls queue up: the first one settles and the next becomes live.
  useEffect(() => {
    setToolRunning(instanceId, running)
    return () => {
      setToolRunning(instanceId, false)
    }
  }, [instanceId, running])

  useEffect(() => {
    if (!running) return
    const body = bodyRef.current
    // A large value is clamped to the real maximum, which stays correct even
    // while off-screen diff rows are only estimated (content-visibility).
    if (body !== null && stickRef.current) body.scrollTop = Number.MAX_SAFE_INTEGER
  }, [running, shown.length])

  const trackScroll = (): void => {
    const body = bodyRef.current
    if (body === null) return
    stickRef.current = body.scrollHeight - body.scrollTop - body.clientHeight < 24
  }

  const status = failed ? '失败' : settled ? '已完成' : phase === 'start' ? '执行中' : '正在写入'

  const title = path === '' ? (toolName === 'write' ? '写入文件' : '编辑文件') : baseName(path)

  return (
    <div className="dsh-genui-filetool" data-streaming={!settled || undefined}>
      <div className="dsh-genui-filetool-head">
        <button
          type="button"
          className="dsh-genui-filetool-path"
          onClick={() => {
            if (path !== '' && openFile !== undefined) openFile(path)
          }}
          title={path}
        >
          <span className="dsh-genui-filetool-name">{title}</span>
          {path !== '' && dirName(path) !== '' ? <span className="dsh-genui-filetool-dir">{dirName(path)}</span> : null}
        </button>
        <span className={`dsh-genui-filetool-status ${failed ? 'dsh-genui-filetool-status-error' : ''}`}>{status}</span>
        <span className="dsh-genui-card-spacer" />
        <span className="dsh-genui-diff-stats">
          {stats.added > 0 ? <span className="dsh-genui-diff-add">+{stats.added}</span> : null}
          {stats.removed > 0 ? <span className="dsh-genui-diff-del">−{stats.removed}</span> : null}
        </span>
      </div>
      {expanded && shown.length > 0 ? (
        <div
          className={`dsh-genui-diff${running ? ' dsh-genui-diff-running' : ''}${expanded ? ' dsh-genui-diff-expanded' : ''}`}
          ref={bodyRef}
          tabIndex={0}
          role="region"
          aria-label="文件改动"
          onScroll={trackScroll}
        >
          {shown.map((line, index) =>
            line.kind === 'gap' ? (
              <div key={index} className="dsh-genui-diff-line dsh-genui-diff-gap">
                ⋯ 省略 {line.hidden} 行
              </div>
            ) : (
              <div key={index} className={`dsh-genui-diff-line dsh-genui-diff-${line.kind}`}>
                <span className="dsh-genui-diff-sign" aria-hidden>
                  {line.kind === 'add' ? '+' : line.kind === 'remove' ? '−' : ' '}
                </span>
                <span className="dsh-genui-diff-text">{line.text}</span>
              </div>
            ),
          )}
        </div>
      ) : expanded ? (
        <div className="dsh-genui-diff dsh-genui-diff-empty">{phase === 'preparing' ? '正在写入…' : '没有内容'}</div>
      ) : null}
      {shown.length > 0 ? (
        <div className="dsh-genui-filetool-foot">
          <button
            type="button"
            className="dsh-genui-diff-more"
            onClick={() => setChoice(value => !(value ?? expanded))}
            aria-expanded={expanded}
          >
            {expanded ? '收起改动' : shown.length > COLLAPSED_LINES ? `展开全部 ${shown.length} 行` : '展开改动'}
          </button>
        </div>
      ) : null}
    </div>
  )
}

interface BoundaryState {
  failed: boolean
}

/** A broken diff must never take the transcript down with it. */
class ToolViewBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  BoundaryState
> {
  override state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  override componentDidCatch(error: unknown): void {
    console.error('[dsh-genui] tool view failed', error)
  }

  override render(): React.ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** Registered entry: one plain row if the detailed view throws. */
export function FileToolView(props: FileToolViewProps): React.ReactElement {
  const path = props.block.args?.text('file_path') ?? ''
  return (
    <ToolViewBoundary
      fallback={
        <div className="dsh-genui-filetool" data-degraded="">
          <div className="dsh-genui-filetool-head">
            <span className="dsh-genui-filetool-path">
              <span className="dsh-genui-filetool-name">{path === '' ? props.toolName : path}</span>
            </span>
            <span className="dsh-genui-filetool-status">视图降级</span>
          </div>
        </div>
      }
    >
      <FileToolViewInner {...props} />
    </ToolViewBoundary>
  )
}
