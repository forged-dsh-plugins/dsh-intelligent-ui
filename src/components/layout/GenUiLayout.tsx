/**
 * Layout containers: side-by-side rows, grids, titled sections, tabs and
 * accordion panels. Children arrive as already-rendered nodes — the card
 * hands in a `renderChild` callback — so nesting stays bounded by the parser
 * and this file never needs to know the full component registry. Tab and
 * fold state lives in the card only, never in the model-facing `state`.
 */
import React, { useCallback, useState } from 'react'
import type { GenUiComponent } from '../../protocol/types'

export type RowComponent = Extract<GenUiComponent, { type: 'row' }>
export type GridComponent = Extract<GenUiComponent, { type: 'grid' }>
export type SectionComponent = Extract<GenUiComponent, { type: 'section' }>
export type TabsComponent = Extract<GenUiComponent, { type: 'tabs' }>
export type AccordionComponent = Extract<GenUiComponent, { type: 'accordion' }>

export type RenderChild = (child: GenUiComponent, index: number) => React.ReactNode

export function RowBlock({ item, renderChild }: { item: RowComponent; renderChild: RenderChild }): React.ReactElement {
  return (
    <div
      className="dsh-genui-row"
      data-gap={item.gap ?? 'm'}
      data-align={item.align ?? 'stretch'}
      data-wrap={item.wrap ? '' : undefined}
    >
      {item.components.map(renderChild)}
    </div>
  )
}

export function GridBlock({
  item,
  renderChild,
}: {
  item: GridComponent
  renderChild: RenderChild
}): React.ReactElement {
  return (
    <div className="dsh-genui-grid" data-columns={item.columns} data-gap={item.gap ?? 'm'}>
      {item.components.map(renderChild)}
    </div>
  )
}

export function SectionBlock({
  item,
  renderChild,
}: {
  item: SectionComponent
  renderChild: RenderChild
}): React.ReactElement {
  return (
    <section className="dsh-genui-section">
      <div className="dsh-genui-section-title">{item.title}</div>
      {item.description !== undefined ? <div className="dsh-genui-section-desc">{item.description}</div> : null}
      <div className="dsh-genui-section-body">{item.components.map(renderChild)}</div>
    </section>
  )
}

export function TabsBlock({
  item,
  renderChild,
}: {
  item: TabsComponent
  renderChild: RenderChild
}): React.ReactElement {
  const [active, setActive] = useState(() => Math.min(item.defaultTab, item.items.length - 1))
  const move = useCallback(
    (direction: 1 | -1) => {
      setActive(current => Math.max(0, Math.min(item.items.length - 1, current + direction)))
    },
    [item.items.length],
  )
  return (
    <div className="dsh-genui-tabs">
      <div
        className="dsh-genui-tablist"
        role="tablist"
        onKeyDown={event => {
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            move(1)
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault()
            move(-1)
          }
        }}
      >
        {item.items.map((panel, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            className="dsh-genui-tab"
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
          >
            {panel.label}
          </button>
        ))}
      </div>
      {item.items.map((panel, index) => (
        <div key={index} role="tabpanel" className="dsh-genui-tabpanel" hidden={index !== active}>
          {panel.components.map(renderChild)}
        </div>
      ))}
    </div>
  )
}

export function AccordionBlock({
  item,
  renderChild,
}: {
  item: AccordionComponent
  renderChild: RenderChild
}): React.ReactElement {
  const [open, setOpen] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {}
    item.items.forEach((panel, index) => {
      if (panel.open) initial[index] = true
    })
    return initial
  })
  const toggle = useCallback(
    (index: number) => {
      setOpen(current => {
        const isOpen = current[index] === true
        if (item.multiple) return { ...current, [index]: !isOpen }
        // Keep visited panels mounted so a collapsed quiz does not lose answers.
        const next: Record<number, boolean> = {}
        item.items.forEach((_, i) => {
          if (current[i] !== undefined) next[i] = false
        })
        next[index] = !isOpen
        return next
      })
    },
    [item.multiple, item.items],
  )
  return (
    <div className="dsh-genui-accordion">
      {item.items.map((panel, index) => {
        const expanded = open[index] === true
        return (
          <div key={index} className="dsh-genui-acc-item" data-open={expanded ? '' : undefined}>
            <button
              type="button"
              className="dsh-genui-acc-toggle"
              aria-expanded={expanded}
              onClick={() => toggle(index)}
            >
              <span className="dsh-genui-acc-chevron" aria-hidden>
                {expanded ? '▾' : '▸'}
              </span>
              {panel.label}
            </button>
            {open[index] !== undefined ? (
              <div hidden={!expanded} className="dsh-genui-acc-body">
                {panel.components.map(renderChild)}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
