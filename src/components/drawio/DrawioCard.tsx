/**
 * draw.io fence rendering.
 *
 * The XML is placed by coordinates, so it is checked before anything is
 * drawn: a structural failure (unparseable XML, missing geometry, dangling
 * edges) blocks the canvas and shows the reason. Warnings keep rendering.
 * The viewer loads on first use and its built-in chrome stays off; zoom
 * controls are ours and follow the host theme.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy'
import { STREAM_INTERVAL_MS, usePacedValue } from '../../hooks/use-paced'
import { label, type Translate } from '../markdown-labels'
import { lintDrawio, type DrawioIssue } from './lint'
import { loadDrawio } from './loader'
import { isDarkTheme, useThemeRevision } from '../../hooks/theme'

export interface DrawioCardProps {
  code: string
  streaming: boolean
  t?: Translate
}

function IssueList({ issues, t }: { issues: DrawioIssue[]; t: DrawioCardProps['t'] }): React.ReactElement {
  const shown = issues.slice(0, 6)
  return (
    <div className="dsh-genui-issues">
      {shown.map((issue, index) => (
        <div key={index} className={`dsh-genui-issue ${issue.level === 'error' ? 'dsh-genui-issue-error' : ''}`}>
          {issue.message}
        </div>
      ))}
      {issues.length > 6 ? <div className="dsh-genui-issue">还有 {issues.length - 6} 条…</div> : null}
      {issues.every(issue => issue.level === 'warning') ? (
        <div className="dsh-genui-issue">{label(t, 'drawio.advisory', '这些只是提醒，图还能看')}</div>
      ) : null}
    </div>
  )
}

function DrawioCardInner({ code: incoming, streaming, t }: DrawioCardProps): React.ReactElement {
  // Linting XML on every delta is the expensive part of a streaming fence.
  const code = usePacedValue(incoming, streaming ? STREAM_INTERVAL_MS.drawio : 0)
  const hostRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<{ graph?: { zoomIn(): void; zoomOut(): void; zoomActual(): void; fit(): void } } | null>(
    null,
  )
  const themeRevision = useThemeRevision()
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showSource, setShowSource] = useState(false)
  const [showIssues, setShowIssues] = useState(true)
  const [force, setForce] = useState(false)
  const { copy, copied } = useCopy(code)
  const lint = useMemo(() => lintDrawio(code), [code])

  const errors = lint.issues.filter(issue => issue.level === 'error')
  // A structural failure holds the canvas back; the reader can override it.
  const blocked = !streaming && errors.length > 0 && !force

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    if (streaming || blocked) return
    let cancelled = false
    setError(null)
    setReady(false)
    void loadDrawio()
      .then(viewer => {
        if (cancelled) return
        host.innerHTML = ''
        const graph = document.createElement('div')
        graph.className = 'mxgraph'
        graph.style.maxWidth = '100%'
        const config = {
          xml: code,
          nav: false,
          toolbar: '',
          resize: true,
          border: 8,
          'check-visible-state': false,
          'dark-mode': isDarkTheme(),
        }
        graph.setAttribute('data-mxgraph', JSON.stringify(config))
        host.appendChild(graph)
        try {
          viewer.createViewerForElement(graph, instance => {
            viewerRef.current = instance as typeof viewerRef.current
            setReady(true)
          })
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause))
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause))
      })
    return () => {
      cancelled = true
      host.innerHTML = ''
    }
  }, [blocked, code, streaming, themeRevision])

  const badge = streaming
    ? null
    : errors.length > 0
      ? label(t, 'drawio.checkFailed', '检查没通过')
      : lint.issues.length > 0
        ? label(t, 'drawio.checkWarn', '检查有提醒')
        : label(t, 'drawio.checkPass', '检查通过')

  return (
    <div className="dsh-genui-card" data-streaming={streaming || undefined}>
      <div className="dsh-genui-card-head">
        <span className="dsh-genui-card-title">{label(t, 'drawio.title', 'drawio 图')}</span>
        <span className="dsh-genui-card-sub">
          {lint.vertices} 个节点 · {lint.edges} 条连线
        </span>
        {badge !== null ? (
          <span
            className={`dsh-genui-badge ${errors.length > 0 ? 'dsh-genui-badge-error' : lint.issues.length > 0 ? 'dsh-genui-badge-warn' : 'dsh-genui-badge-ok'}`}
          >
            {badge}
          </span>
        ) : null}
        <span className="dsh-genui-card-spacer" />
        {lint.issues.length > 0 ? (
          <button type="button" className="dsh-genui-btn" onClick={() => setShowIssues(value => !value)}>
            {showIssues
              ? label(t, 'drawio.hideIssues', '收起检查')
              : label(t, 'drawio.showIssues', `检查 ${lint.issues.length}`)}
          </button>
        ) : null}
        <button type="button" className="dsh-genui-btn" onClick={() => setShowSource(value => !value)}>
          {showSource ? label(t, 'ui.showUi', '看界面') : label(t, 'ui.showSource', '看源码')}
        </button>
        <button type="button" className="dsh-genui-btn" onClick={copy}>
          {copied ? label(t, 'copied', '已复制') : label(t, 'copy', '复制')}
        </button>
      </div>
      {showIssues && lint.issues.length > 0 ? <IssueList issues={lint.issues} t={t} /> : null}
      {blocked ? (
        <div className="dsh-genui-card-body">
          <div className="dsh-genui-error">
            {label(t, 'drawio.blocked', '检查发现结构问题，先没画。改好源码，或者点「仍然渲染」硬来。')}
          </div>
          <pre className="dsh-genui-card-source">
            <code>{code}</code>
          </pre>
          <button type="button" className="dsh-genui-action" onClick={() => setForce(true)}>
            {label(t, 'drawio.force', '仍然渲染')}
          </button>
        </div>
      ) : showSource ? (
        <pre className="dsh-genui-card-source">
          <code>{code}</code>
        </pre>
      ) : (
        <>
          <div className="dsh-genui-zoom">
            <button
              type="button"
              className="dsh-genui-zoom-btn"
              aria-label="zoom out"
              onClick={() => viewerRef.current?.graph?.zoomOut()}
            >
              −
            </button>
            <button type="button" className="dsh-genui-zoom-btn" onClick={() => viewerRef.current?.graph?.zoomActual()}>
              100%
            </button>
            <button
              type="button"
              className="dsh-genui-zoom-btn"
              aria-label="zoom in"
              onClick={() => viewerRef.current?.graph?.zoomIn()}
            >
              ＋
            </button>
            <button type="button" className="dsh-genui-zoom-btn" onClick={() => viewerRef.current?.graph?.fit()}>
              {label(t, 'drawio.fit', '适应')}
            </button>
          </div>
          <div className="dsh-genui-drawio">
            {streaming ? <div className="dsh-genui-pending">{label(t, 'diagram.drawing', '正在画图…')}</div> : null}
            {!streaming && !ready && error === null ? (
              <div className="dsh-genui-pending">{label(t, 'drawio.loading', '正在加载查看器…')}</div>
            ) : null}
            {!streaming && error !== null ? (
              <div className="dsh-genui-error">
                {label(t, 'drawio.error', '图没渲染出来')}：{error}
              </div>
            ) : null}
            {/*
              The viewer owns this node's children outright: it clears and
              rebuilds them itself. Keeping React out of it is what stops the
              reconciler from deleting nodes it no longer owns.
            */}
            <div className="dsh-genui-drawio-canvas" ref={hostRef} />
          </div>
        </>
      )}
    </div>
  )
}

/** Re-render only when this card's own inputs change. */
export const DrawioCard = React.memo(DrawioCardInner)
