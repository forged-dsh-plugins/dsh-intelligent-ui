import React, { useMemo } from 'react'
import { parseGenUi } from '../../protocol/schema'
import type { GenUiBlock, GenUiComponent } from '../../protocol/types'
import { computeChart, computeState, errorText } from '../../protocol/formula'
import { isFormField } from '../../protocol/forms'
import { useCardValues } from './use-card-values'
import { label, markdownLabels } from '../markdown-labels'
import { LearningBlock } from '../learning/LearningBlock'
import { SpatialBlock } from '../spatial/SpatialBlock'
import { MediaExplorer } from '../media/MediaExplorer'
import { FormControl } from '../controls/FormControl'
import { GenUiCode } from '../code/GenUiCode'
import { GenUiTree } from '../tree/GenUiTree'
import { GenUiDiagram } from '../mermaid/GenUiDiagram'
import { GenUiDiff } from '../code/GenUiDiff'
import { GenUiRangeMap } from '../chart/GenUiRangeMap'
import { GenUiTerminal } from '../code/GenUiTerminal'
import { GenUiFlow } from '../chart/GenUiFlow'
import { GenUiImage, GenUiMath, GenUiQuote } from '../media/MediaBlocks'
import { GenUiPreview } from '../media/GenUiPreview'
import { AccordionBlock, GridBlock, RowBlock, SectionBlock, TabsBlock, type RenderChild } from '../layout/GenUiLayout'
import type { RenderContext } from './context'
import { ButtonBlock, ControlBlock } from '../controls/Controls'
import {
  CalloutBlock,
  DividerBlock,
  KvBlock,
  ListBlock,
  MarkdownBlock,
  ProgressBlock,
  StatCell,
  StepsBlock,
  TagsBlock,
  TimelineBlock,
} from '../display/DisplayBlocks'
import { PlanBlock } from '../plan/PlanBlock'
import { ChartExplorer, TableBlock } from '../table/TableBlock'

const EMPTY_STATE: GenUiBlock['state'] = {}

function renderComponent(item: GenUiComponent, context: RenderContext, index: number): React.ReactNode {
  if (isFormField(item)) return <FormControl key={index} item={item} context={context} />
  switch (item.type) {
    case 'compare':
    case 'quiz':
    case 'flashcards':
    case 'walkthrough':
      return <LearningBlock key={index} item={item} />
    case 'gallery':
    case 'audio':
    case 'video':
      return <MediaExplorer key={index} item={item} />
    case 'map':
    case 'schematic':
      return <SpatialBlock key={index} item={item} />
    case 'stat':
      return <StatCell key={index} item={item} state={context.state} />
    case 'table':
      return <TableBlock key={index} item={item} state={context.state} context={context} />
    case 'timeline':
      return <TimelineBlock key={index} item={item} state={context.state} />
    case 'callout':
      return <CalloutBlock key={index} item={item} state={context.state} />
    case 'markdown':
      return <MarkdownBlock key={index} item={item} context={context} />
    case 'code':
      return <GenUiCode key={index} item={item} t={context.t} />
    case 'tree':
      return <GenUiTree key={index} item={item} />
    case 'row':
    case 'grid':
    case 'section':
    case 'tabs':
    case 'accordion': {
      const renderChild: RenderChild = (child, childIndex) => renderComponent(child, context, childIndex)
      if (item.type === 'row') return <RowBlock key={index} item={item} renderChild={renderChild} />
      if (item.type === 'grid') return <GridBlock key={index} item={item} renderChild={renderChild} />
      if (item.type === 'section') return <SectionBlock key={index} item={item} renderChild={renderChild} />
      if (item.type === 'tabs') return <TabsBlock key={index} item={item} renderChild={renderChild} />
      return <AccordionBlock key={index} item={item} renderChild={renderChild} />
    }
    case 'terminal':
      return <GenUiTerminal key={index} item={item} />
    case 'diagram':
      return <GenUiDiagram key={index} item={item} streaming={context.streaming} />
    case 'diff':
      return <GenUiDiff key={index} item={item} />
    case 'range-map':
      return <GenUiRangeMap key={index} item={item} />
    case 'flow':
      return <GenUiFlow key={index} item={item} />
    case 'image':
      return <GenUiImage key={index} item={item} />
    case 'quote':
      return <GenUiQuote key={index} item={item} />
    case 'math':
      return <GenUiMath key={index} item={item} />
    case 'preview':
      return <GenUiPreview key={index} item={item} />
    case 'select':
    case 'slider':
    case 'checkbox':
    case 'input':
    case 'radio':
      return <ControlBlock key={index} item={item} context={context} />
    case 'button':
      return <ButtonBlock key={index} item={item} context={context} />
    case 'chart': {
      try {
        return <ChartExplorer key={index} item={computeChart(item, context.state)} context={context} />
      } catch (error) {
        return (
          <div key={index} className="dsh-genui-error" role="status">
            无法绘图：{errorText(error)}
          </div>
        )
      }
    }
    case 'progress':
      return <ProgressBlock key={index} item={item} state={context.state} />
    case 'tags':
      return <TagsBlock key={index} item={item} state={context.state} />
    case 'kv':
      return <KvBlock key={index} item={item} state={context.state} />
    case 'steps':
      return <StepsBlock key={index} item={item} state={context.state} />
    case 'divider':
      return <DividerBlock key={index} item={item} state={context.state} />
    case 'list':
      return <ListBlock key={index} item={item} state={context.state} />
    case 'plan':
      return <PlanBlock key={index} item={item} state={context.state} />
  }
}

type Group =
  | { kind: 'stats'; items: GenUiComponent[] }
  | { kind: 'controls'; items: GenUiComponent[] }
  | { kind: 'block'; item: GenUiComponent }

function groupComponents(block: GenUiBlock): Group[] {
  const groups: Group[] = []
  for (const item of block.components) {
    const last = groups[groups.length - 1]
    const isStat = item.type === 'stat'
    const isControl = 'stateKey' in item
    if (isStat && last?.kind === 'stats') last.items.push(item)
    else if (isControl && last?.kind === 'controls') last.items.push(item)
    else if (isStat) groups.push({ kind: 'stats', items: [item] })
    else if (isControl) groups.push({ kind: 'controls', items: [item] })
    else groups.push({ kind: 'block', item })
  }
  return groups
}

interface CardBodyProps extends Pick<RenderContext, 'idPrefix' | 't' | 'streaming' | 'requestAction' | 'pendingLabel'> {
  code: string
  validatedBlock?: GenUiBlock
  showSource: boolean
}

// The form state survives switching between the rendered card and its source.
export const CardBody = React.memo(function CardBody({
  code,
  validatedBlock,
  showSource,
  ...props
}: CardBodyProps): React.ReactElement {
  const { streaming, t } = props
  const parsed = useMemo(
    () => (validatedBlock === undefined ? parseGenUi(code) : { ok: true as const, block: validatedBlock }),
    [code, validatedBlock],
  )
  const [values, setValue] = useCardValues(parsed.ok ? parsed.block.state : EMPTY_STATE)
  const computed = parsed.ok ? parsed.block.computed : undefined
  const { state, errors } = useMemo(() => computeState(values, computed), [values, computed])
  const labels = useMemo(() => markdownLabels(t), [t])

  const source = (
    <pre className="dsh-genui-card-source">
      <code>{code}</code>
    </pre>
  )
  if (!parsed.ok) {
    if (showSource) return source
    if (streaming) {
      return (
        <div className="dsh-genui-card-body">
          <div className="dsh-genui-pending">{label(t, 'ui.building', '正在生成界面…')}</div>
        </div>
      )
    }
    return (
      <div className="dsh-genui-card-body">
        <div className="dsh-genui-error">
          {label(t, 'ui.error', '这段界面没解析出来')}
          {parsed.error !== undefined ? `：${parsed.error}` : ''}
        </div>
        <pre className="dsh-genui-card-source">
          <code>{code}</code>
        </pre>
      </div>
    )
  }
  const block = parsed.block
  if (block.components.length === 0 && block.unknown.length === 0) {
    return (
      <div className="dsh-genui-card-body">
        <div className="dsh-genui-pending">{label(t, 'ui.empty', '界面是空的')}</div>
      </div>
    )
  }
  const context: RenderContext = { ...props, state, setValue, labels }
  return (
    <>
      {showSource && source}
      <div className="dsh-genui-blocks" hidden={showSource}>
        {errors.length > 0 ? (
          <div className="dsh-genui-error" role="status">
            {errors.join('，')}
          </div>
        ) : null}
        {groupComponents(block).map((group, index) => {
          if (group.kind === 'block') return renderComponent(group.item, context, index)
          return (
            <div key={index} className={group.kind === 'stats' ? 'dsh-genui-stats' : 'dsh-genui-controls'}>
              {group.items.map((item, itemIndex) => renderComponent(item, context, itemIndex))}
            </div>
          )
        })}
        {block.limits.length > 0 ? <div className="dsh-genui-limits">{block.limits.join('，')}</div> : null}
        {block.unknown.length > 0 ? (
          <div className="dsh-genui-unknown">
            {label(t, 'ui.unknown', '这些类型还不支持')}：{block.unknown.join('、')}
          </div>
        ) : null}
      </div>
    </>
  )
})
