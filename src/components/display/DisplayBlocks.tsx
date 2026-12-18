import React from 'react'
import { useHostUi } from '../host-ui'
import { interpolate } from '../../protocol/values'
import type { CalloutTone, ListState, StatTone, TimelineTone } from '../../protocol/types'
import type { BlockProps, ContextBlockProps } from '../card/context'

const STAT_TONE_CLASS: Record<StatTone, string> = {
  up: 'dsh-genui-tone-up',
  down: 'dsh-genui-tone-down',
  neutral: 'dsh-genui-tone-neutral',
  warning: 'dsh-genui-tone-warning',
}

const TIMELINE_TONE_CLASS: Record<TimelineTone, string> = {
  done: 'dsh-genui-tone-up',
  error: 'dsh-genui-tone-down',
  warning: 'dsh-genui-tone-warning',
  idle: 'dsh-genui-tone-neutral',
}

const CALLOUT_TONE_CLASS: Record<CalloutTone, string> = {
  info: 'dsh-genui-callout-info',
  success: 'dsh-genui-callout-success',
  warning: 'dsh-genui-callout-warning',
  error: 'dsh-genui-callout-error',
}

/** Prose inside the card: the host markdown pipeline, HTML omitted. */
export function MarkdownBlock({ item, context }: ContextBlockProps<'markdown'>): React.ReactElement {
  const { MarkdownText } = useHostUi()
  return (
    <div className="dsh-genui-markdown" data-compact={item.variant === 'compact' ? '' : undefined}>
      <MarkdownText
        text={interpolate(item.text, context.state)}
        labels={context.labels}
        variant={item.variant === 'compact' ? 'compact' : 'body'}
        omitHtml
      />
    </div>
  )
}

/**
 * A trend line small enough to live inside a metric tile.
 *
 * No axes, no labels, no hover: the tile's value and delta already carry the
 * reading, and the line only shows the shape.
 */
function Sparkline({ values }: { values: readonly number[] }): React.ReactElement {
  const width = 96
  const height = 26
  const pad = 2
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min === 0 ? 1 : max - min
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0
  const points = values.map((value, index) => {
    const x = pad + step * index
    const y = pad + (1 - (value - min) / span) * (height - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const line = points.join(' ')
  const area = `${pad},${height - pad} ${line} ${(pad + step * (values.length - 1)).toFixed(1)},${height - pad}`
  return (
    <svg className="dsh-genui-spark" viewBox={`0 0 ${width} ${height}`} role="presentation" aria-hidden="true">
      <polygon points={area} className="dsh-genui-spark-area" />
      <polyline points={line} className="dsh-genui-spark-line" />
      <circle
        cx={pad + step * (values.length - 1)}
        cy={pad + (1 - ((values[values.length - 1] ?? 0) - min) / span) * (height - pad * 2)}
        r={2}
        className="dsh-genui-spark-dot"
      />
    </svg>
  )
}

export function StatCell({ item, state }: BlockProps<'stat'>): React.ReactElement {
  return (
    <div
      className="dsh-genui-stat"
      data-spark={item.spark !== undefined ? '' : undefined}
      data-tone={item.tone ?? 'neutral'}
    >
      <div className="dsh-genui-stat-label">{interpolate(item.label, state)}</div>
      <div className="dsh-genui-stat-row">
        <div className="dsh-genui-stat-value">{interpolate(item.value, state)}</div>
        {item.spark !== undefined ? <Sparkline values={item.spark} /> : null}
      </div>
      {item.delta !== undefined ? (
        <div className={`dsh-genui-stat-delta ${STAT_TONE_CLASS[item.tone ?? 'neutral']}`}>
          {interpolate(item.delta, state)}
        </div>
      ) : null}
      {item.note !== undefined ? <div className="dsh-genui-stat-note">{interpolate(item.note, state)}</div> : null}
    </div>
  )
}

export function TimelineBlock({ item, state }: BlockProps<'timeline'>): React.ReactElement {
  return (
    <ol className="dsh-genui-timeline">
      {item.items.map((entry, index) => (
        <li key={index} className="dsh-genui-timeline-item">
          <span className={`dsh-genui-timeline-dot ${TIMELINE_TONE_CLASS[entry.tone ?? 'idle']}`} aria-hidden />
          <div className="dsh-genui-timeline-body">
            <div className="dsh-genui-timeline-head">
              <span className="dsh-genui-timeline-title">{interpolate(entry.title, state)}</span>
              {entry.time !== undefined ? (
                <span className="dsh-genui-timeline-time">{interpolate(entry.time, state)}</span>
              ) : null}
            </div>
            {entry.description !== undefined ? (
              <div className="dsh-genui-timeline-desc">{interpolate(entry.description, state)}</div>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function CalloutBlock({ item, state }: BlockProps<'callout'>): React.ReactElement {
  return (
    <div className={`dsh-genui-callout ${CALLOUT_TONE_CLASS[item.tone ?? 'info']}`}>
      {item.title !== undefined ? (
        <div className="dsh-genui-callout-title">{interpolate(item.title, state)}</div>
      ) : null}
      <div className="dsh-genui-callout-text">{interpolate(item.text, state)}</div>
    </div>
  )
}

export function ProgressBlock({ item, state }: BlockProps<'progress'>): React.ReactElement {
  const percent = Math.round((item.value / item.max) * 100)
  const tone = item.tone ?? 'info'
  return (
    <div className={`dsh-genui-progress dsh-genui-chip-${tone}`}>
      <div className="dsh-genui-progress-head">
        <span className="dsh-genui-progress-label">{interpolate(item.label, state)}</span>
        <span className="dsh-genui-progress-value">{percent}%</span>
      </div>
      <div
        className="dsh-genui-progress-track"
        role="progressbar"
        aria-valuenow={item.value}
        aria-valuemin={0}
        aria-valuemax={item.max}
        aria-label={interpolate(item.label, state)}
      >
        <span className="dsh-genui-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      {item.note !== undefined ? <div className="dsh-genui-progress-note">{interpolate(item.note, state)}</div> : null}
    </div>
  )
}

export function TagsBlock({ item, state }: BlockProps<'tags'>): React.ReactElement {
  return (
    <div className="dsh-genui-tags">
      {item.title !== undefined ? <div className="dsh-genui-block-title">{interpolate(item.title, state)}</div> : null}
      <div className="dsh-genui-tag-row">
        {item.items.map((entry, index) => (
          <span key={index} className={`dsh-genui-chip dsh-genui-chip-${entry.tone}`}>
            {interpolate(entry.label, state)}
          </span>
        ))}
      </div>
    </div>
  )
}

export function KvBlock({ item, state }: BlockProps<'kv'>): React.ReactElement {
  return (
    <div className="dsh-genui-kv">
      {item.title !== undefined ? <div className="dsh-genui-block-title">{interpolate(item.title, state)}</div> : null}
      <dl className="dsh-genui-kv-grid">
        {item.items.map((entry, index) => (
          <div key={index} className="dsh-genui-kv-item">
            <dt>{interpolate(entry.key, state)}</dt>
            <dd>{interpolate(entry.value, state)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function StepsBlock({ item, state }: BlockProps<'steps'>): React.ReactElement {
  return (
    <div className="dsh-genui-steps">
      {item.title !== undefined ? <div className="dsh-genui-block-title">{interpolate(item.title, state)}</div> : null}
      <ol className="dsh-genui-step-row">
        {item.items.map((entry, index) => (
          <li
            key={index}
            className={`dsh-genui-step dsh-genui-step-${entry.state}`}
            data-last={index === item.items.length - 1 ? '' : undefined}
          >
            <span className="dsh-genui-step-dot" aria-hidden />
            <span className="dsh-genui-step-body">
              <span className="dsh-genui-step-label">{interpolate(entry.label, state)}</span>
              {entry.note !== undefined ? (
                <span className="dsh-genui-step-note">{interpolate(entry.note, state)}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function DividerBlock({ item, state }: BlockProps<'divider'>): React.ReactElement {
  if (item.label === undefined) return <hr className="dsh-genui-divider" />
  return (
    <div className="dsh-genui-divider dsh-genui-divider-labelled">
      <span className="dsh-genui-divider-label">{interpolate(item.label, state)}</span>
    </div>
  )
}

const LIST_MARK: Record<Exclude<ListState, 'none'>, string> = {
  done: '✓',
  error: '✕',
  warning: '!',
  info: '·',
  todo: '○',
}

export function ListBlock({ item, state }: BlockProps<'list'>): React.ReactElement {
  return (
    <div className="dsh-genui-list">
      {item.title !== undefined ? <div className="dsh-genui-block-title">{interpolate(item.title, state)}</div> : null}
      <ul className="dsh-genui-list-items">
        {item.items.map((entry, index) => (
          <li key={index} className="dsh-genui-list-item" data-state={entry.state}>
            {entry.state === 'none' ? null : (
              <span className="dsh-genui-list-mark" aria-hidden>
                {LIST_MARK[entry.state]}
              </span>
            )}
            <span className="dsh-genui-list-text">
              {interpolate(entry.text, state)}
              {entry.note !== undefined ? (
                <span className="dsh-genui-list-note">{interpolate(entry.note, state)}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
