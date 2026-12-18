/**
 * Proportional segment bar for byte layouts and memory maps. Segments are
 * placed by offset over the total width; gaps stay blank, and a segment that
 * runs past the total keeps its bar but is flagged red in the legend. When
 * the parser found overlapping segments the bar is replaced by the data
 * table plus the reason — wrong data should not be drawn as if it were fine.
 */
import React from 'react'
import type { GenUiComponent, RangeTone } from '../../protocol/types'

export type RangeMapComponent = Extract<GenUiComponent, { type: 'range-map' }>

const TONE_CLASS: Record<RangeTone, string> = {
  neutral: 'dsh-genui-range-neutral',
  info: 'dsh-genui-range-info',
  success: 'dsh-genui-range-success',
  warning: 'dsh-genui-range-warning',
  error: 'dsh-genui-range-error',
}

function formatOffset(value: number, unit: string): string {
  return unit === 'byte' && value >= 1024 ? `${value} (${(value / 1024).toFixed(1)} KiB)` : String(value)
}

export function GenUiRangeMap({ item }: { item: RangeMapComponent }): React.ReactElement {
  const overflow = (offset: number, length: number): boolean => offset + length > item.total

  return (
    <div className="dsh-genui-range">
      {item.title !== undefined ? <div className="dsh-genui-block-title">{item.title}</div> : null}
      {item.overlapError !== undefined ? (
        <div className="dsh-genui-error">段有重叠：{item.overlapError}，先改数据再看图</div>
      ) : (
        <div
          className="dsh-genui-range-bar"
          role="img"
          aria-label={`${item.title ?? '分段图'}，总长 ${item.total} ${item.unit}`}
        >
          {item.segments.map((segment, index) => {
            const left = (segment.offset / item.total) * 100
            const width = (segment.length / item.total) * 100
            const beyond = overflow(segment.offset, segment.length)
            return (
              <span
                key={index}
                className={`dsh-genui-range-seg ${TONE_CLASS[segment.tone ?? 'neutral']}`}
                style={{ left: `${left}%`, width: `max(2px, ${width}%)` }}
                data-beyond={beyond ? '' : undefined}
                title={segment.note !== undefined ? `${segment.label}：${segment.note}` : segment.label}
              />
            )
          })}
        </div>
      )}
      <ul className="dsh-genui-range-legend">
        {item.segments.map((segment, index) => (
          <li key={index} data-beyond={overflow(segment.offset, segment.length) ? '' : undefined}>
            <span className={`dsh-genui-range-dot ${TONE_CLASS[segment.tone ?? 'neutral']}`} aria-hidden />
            <span className="dsh-genui-range-label">{segment.label}</span>
            <span className="dsh-genui-range-nums">
              {formatOffset(segment.offset, item.unit)} · 长 {formatOffset(segment.length, item.unit)}
            </span>
            {overflow(segment.offset, segment.length) ? <span className="dsh-genui-range-beyond">越界</span> : null}
            {segment.note !== undefined ? <span className="dsh-genui-range-note">{segment.note}</span> : null}
          </li>
        ))}
      </ul>
      <div className="dsh-genui-range-total">
        总长 {formatOffset(item.total, item.unit)} {item.unit}
      </div>
      {item.truncatedFrom !== undefined ? (
        <div className="dsh-genui-range-truncated">已截断，原有 {item.truncatedFrom} 段</div>
      ) : null}
    </div>
  )
}
