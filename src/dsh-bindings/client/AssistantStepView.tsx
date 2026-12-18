/**
 * The assistant-step renderer.
 *
 * Replaces the shipped view at a lower registration priority. Text blocks are
 * split around Mermaid fences: prose keeps the host Markdown renderer, fences
 * become diagram cards. Reasoning and images stay available, and every block
 * is guarded so one bad value cannot take the reply down with it.
 */
import React, { Fragment, memo, useCallback, useMemo, useSyncExternalStore } from 'react'
import { CodeBlock, JsonBlock, MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives'
import type {
  AssistantBlock,
  AssistantChatData,
  ChatNodeViewProps,
  ContextNotice,
  TurnProcessOwner,
  UseGroupAction,
} from './types'
import { REPAIR_SOURCE } from '../repair'
import { hardenBreaks, splitFences, type Fence } from '../../protocol/fences'
import { validateGenUiFence } from '../../post-check'
import { HostUiProvider } from '../../components/host-ui'
import { sendPrompt } from './runtime'
import { repairRows, type Overrides } from './repairs'
import { STREAM_INTERVAL_MS, usePacedValue } from '../../hooks/use-paced'
import { label, markdownLabels } from '../../components/markdown-labels'
import { BlockError } from '../../components/BlockError'
import { DrawioCard } from '../../components/drawio/DrawioCard'
import { GenUiCard } from '../../components/card/GenUiCard'
import { MermaidCard } from '../../components/mermaid/MermaidCard'
import { ReasoningRow } from './ReasoningRow'

interface BoundaryProps {
  children: React.ReactNode
  fallback: React.ReactNode
}

interface BoundaryState {
  failed: boolean
}

/** Local error boundary: a broken block degrades to its fallback, not a white page. */
class RenderBoundary extends React.Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  override componentDidCatch(error: unknown): void {
    console.error('[dsh-genui] block render failed', error)
  }

  override render(): React.ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

interface TextBlockProps {
  text: string
  streaming: boolean
  status: AssistantChatData['status']
  turnOpen: boolean
  overrides?: Map<number, Fence | null>
  labels: ReturnType<typeof markdownLabels>
  t: ChatNodeViewProps['t']
  sessionId?: string
  messageId?: string
  blockIndex: number
  /** Only finalized durable messages expose selection interactions. */
  textInteractionSource?: boolean
}

const hostUi = { MarkdownText, CodeBlock }

function CardFailure() {
  return (
    <span role="status" className="dsh-genui-error">
      组件生成失败
    </span>
  )
}

function CheckedCard({
  fence,
  fenceStart,
  sessionId,
  messageId,
  blockIndex,
  t,
  turnOpen,
}: Pick<TextBlockProps, 'sessionId' | 'messageId' | 'blockIndex' | 't' | 'turnOpen'> & {
  fence: Fence
  fenceStart: number
}) {
  const { code, closed, lang, start, end } = fence
  const { block } = useMemo(
    () => validateGenUiFence({ code, closed, lang, start, end }),
    [code, closed, lang, start, end],
  )
  if (!block)
    return turnOpen ? (
      <span role="status" className="dsh-genui-pending">
        正在检查界面…
      </span>
    ) : (
      <CardFailure />
    )
  return (
    <GenUiCard
      code={fence.code}
      validatedBlock={block}
      streaming={false}
      scope={sessionId && messageId ? { sessionId, messageId, blockIndex, fenceStart } : undefined}
      onSend={sessionId ? text => sendPrompt(sessionId, text) : undefined}
      t={t}
    />
  )
}

/**
 * Streaming text is redrawn on a fixed cadence. Every delta used to re-parse
 * the whole reply and re-render every card in it; at 60 Hz that is far more
 * work than the reader can see, and it made long replies with charts feel
 * stuck. Settled text bypasses the pacer entirely.
 */
const TextBlock = memo(function TextBlock({
  text,
  streaming,
  status,
  turnOpen,
  overrides,
  labels,
  t,
  sessionId,
  messageId,
  blockIndex,
  textInteractionSource,
}: TextBlockProps): React.ReactElement {
  const paced = usePacedValue(text, streaming ? STREAM_INTERVAL_MS.message : 0)
  const parts = useMemo(
    () =>
      splitFences(paced, ['mermaid', 'genui', 'drawio']).map(part =>
        part.kind === 'markdown' ? { ...part, text: hardenBreaks(part.text) } : part,
      ),
    [paced],
  )
  const plain = parts.length === 1 && parts[0]?.kind === 'markdown'
  if (plain) {
    return (
      <MarkdownText text={paced} streaming={streaming} labels={labels} textInteractionSource={textInteractionSource} />
    )
  }
  const last = parts.length - 1
  return (
    <div className="dsh-genui-body">
      {parts.map((part, index) => {
        if (part.kind === 'markdown') {
          return (
            <MarkdownText
              key={index}
              text={part.text}
              streaming={streaming && index === last}
              labels={labels}
              textInteractionSource={textInteractionSource}
            />
          )
        }
        if (part.fence.lang === 'genui') {
          if (status === 'running')
            return (
              <span key={index} role="status" className="dsh-genui-pending">
                正在生成界面…
              </span>
            )
          if (status !== 'settled') return null
          const replacement = overrides?.get(part.fence.start)
          if (replacement === null) return null
          const fence = replacement ?? part.fence
          return (
            <RenderBoundary key={`${index}:${replacement !== undefined}`} fallback={<CardFailure />}>
              <CheckedCard
                fence={fence}
                fenceStart={part.fence.start}
                sessionId={sessionId}
                messageId={messageId}
                blockIndex={blockIndex}
                t={t}
                turnOpen={turnOpen}
              />
            </RenderBoundary>
          )
        }
        const fenceStreaming = streaming && !part.fence.closed
        const title =
          part.fence.lang === 'mermaid'
            ? label(t, 'diagram.title', '图表')
            : part.fence.lang === 'drawio'
              ? label(t, 'drawio.title', 'drawio 图')
              : label(t, 'ui.title', '界面')
        return (
          <RenderBoundary
            key={index}
            fallback={<BlockError title={`${title}没能渲染`} source={part.fence.code} t={t} />}
          >
            {part.fence.lang === 'drawio' ? (
              <DrawioCard code={part.fence.code} streaming={fenceStreaming} t={t} />
            ) : (
              <MermaidCard code={part.fence.code} streaming={fenceStreaming} t={t} />
            )}
          </RenderBoundary>
        )
      })}
    </div>
  )
})

function reasoningHiddenFor(turnProcess: TurnProcessOwner | undefined, data: { step: number }): boolean {
  return (
    turnProcess !== undefined &&
    turnProcess.foldable &&
    turnProcess.spec.answerStep === data.step &&
    turnProcess.spec.inlineReasoning &&
    !turnProcess.open
  )
}

const AssistantStepView = memo(function AssistantStepView(
  props: ChatNodeViewProps & { overrides?: Overrides },
): React.ReactElement | null {
  const { node, groupPart, useDisclosure, useGroupAction, turnProcess, renderFactorySlot, sessionId, t } = props
  const data = node.data
  const streaming = data.status === 'running'
  const interrupted = data.status === 'interrupted'
  const labels = useMemo(() => markdownLabels(t), [t])
  const reasoningHidden = reasoningHiddenFor(turnProcess, data)
  const revealProcess = useCallback(() => {
    turnProcess?.setOpen(true)
  }, [turnProcess])

  const blocks = data.blocks
  const hasVisible = streaming || interrupted || blocks.some(block => block !== undefined && block.kind !== 'tool-call')
  if (!hasVisible) return null

  const last = blocks.length - 1
  const rendered: React.ReactNode[] = []
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (block === undefined) continue
    if (groupPart === 'reasoning' && block.kind !== 'reasoning') continue
    if (groupPart === 'response' && block.kind === 'reasoning') continue
    switch (block.kind) {
      case 'text':
        rendered.push(
          <TextBlock
            key={index}
            text={block.text}
            streaming={streaming && index === last}
            status={data.status}
            turnOpen={node.location?.turn?.status === 'open'}
            overrides={props.overrides?.get(index)}
            labels={labels}
            t={t}
            sessionId={sessionId}
            messageId={data.finalNode?.messageId}
            blockIndex={index}
            textInteractionSource={data.status === 'settled' && data.finalNode?.messageId !== undefined}
          />,
        )
        break
      case 'reasoning': {
        if (block.text.trim() === '') break
        rendered.push(
          <ProcessReasoning key={index} hidden={reasoningHidden} reveal={revealProcess} useGroupAction={useGroupAction}>
            <ReasoningRow
              text={block.text}
              running={streaming && index === last}
              useDisclosure={useDisclosure}
              labels={labels}
              t={t}
            />
          </ProcessReasoning>,
        )
        break
      }
      case 'image': {
        const start = index
        const group: unknown[] = []
        while (index < blocks.length && blocks[index]?.kind === 'image') {
          group.push((blocks[index] as { attachment: unknown }).attachment)
          index += 1
        }
        index -= 1
        if (typeof renderFactorySlot === 'function') {
          rendered.push(
            <Fragment key={start}>
              {renderFactorySlot(
                'conversation.images.content',
                { images: group.map(attachment => ({ attachment })), align: 'start' },
                { fallback: null },
              )}
            </Fragment>,
          )
        }
        break
      }
      case 'tool-call':
        break
      default:
        rendered.push(
          <JsonBlock
            key={index}
            label={label(t, 'message.unknownBlock', 'Unknown content block')}
            payload={block.block}
            truncatedLabel={total => label(t, 'json.truncated', `… truncated, ${total} characters total`, { total })}
          />,
        )
    }
  }

  const showStopped =
    interrupted &&
    (groupPart === undefined ||
      groupPart === 'response' ||
      !blocks.some(block => block !== undefined && block.kind !== 'reasoning' && block.kind !== 'tool-call'))

  return (
    <div className="dsh-genui-root" data-streaming={streaming || undefined}>
      <div className="dsh-genui-body">
        {rendered}
        {showStopped ? <span className="dsh-genui-stopped">{label(t, 'message.stopped', 'Stopped')}</span> : null}
      </div>
    </div>
  )
})

interface ProcessReasoningProps {
  hidden: boolean
  reveal: () => void
  useGroupAction?: UseGroupAction
  children: React.ReactNode
}

function ProcessReasoning({ useGroupAction, ...props }: ProcessReasoningProps): React.ReactElement {
  if (typeof useGroupAction !== 'function') {
    return <div data-turn-process-inline={props.hidden || undefined}>{props.children}</div>
  }
  return <GroupedReasoning {...props} useGroupAction={useGroupAction} />
}

function GroupedReasoning({
  hidden,
  reveal,
  useGroupAction,
  children,
}: Required<ProcessReasoningProps>): React.ReactElement {
  const ref = useGroupAction(hidden, reveal)
  return (
    <div ref={ref ?? undefined} data-turn-process-inline={hidden || undefined}>
      {children}
    </div>
  )
}

/** Last-resort renderer: plain text, used only when the real view throws. */
function PlainReply({ blocks }: { blocks: readonly (AssistantBlock | undefined)[] }): React.ReactElement {
  const text = blocks
    .filter((block): block is { kind: 'text'; text: string } => block !== undefined && block.kind === 'text')
    .flatMap(block =>
      splitFences(block.text, ['genui']).map(part => (part.kind === 'markdown' ? part.text : '[界面未显示]')),
    )
    .join('\n\n')
  return (
    <div className="dsh-genui-root">
      <pre className="dsh-genui-card-source">{text}</pre>
    </div>
  )
}

type WithChat = ChatNodeViewProps & Required<Pick<ChatNodeViewProps, 'useChat'>>

function LinkedReply({ useChat, ...props }: WithChat) {
  const { turn, step } = props.node.data
  const notices = useChat(chat => chat.nodes.turnDataSource(turn, 'context'))
  const contexts = useSyncExternalStore(notices.subscribe, notices.getSnapshot, notices.getSnapshot)
  if (!contexts.some(entry => entry.source.kind === REPAIR_SOURCE)) return <AssistantStepView {...props} />
  return <RepairedReply {...props} useChat={useChat} contexts={contexts} key={step} />
}

function RepairedReply({ useChat, contexts, ...props }: WithChat & { contexts: readonly ContextNotice[] }) {
  const { turn, step } = props.node.data
  const source = useChat(chat => chat.nodes.turnDataSource(turn, 'assistant-step'))
  const steps = useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
  const { rows, parents } = useMemo(() => repairRows(turn, steps, contexts), [turn, steps, contexts])
  const usePresentation = props.usePresentation ?? noPresentation
  const keepAll = usePresentation(policy => policy.foldedReplies === 'all')
  const process = props.turnProcess
  const folded = process?.foldable && !process.open && !keepAll
  const visible = [step]
  // The last correction can be the only unfolded answer. Keep the original text and valid siblings with it.
  if (folded && process.spec.answerStep === step && props.groupPart !== 'reasoning') {
    let parent = parents.get(step)
    while (parent !== undefined) {
      visible.unshift(parent)
      parent = parents.get(parent)
    }
  }
  return (
    <>
      {visible.map(id => {
        const row = rows.get(id)
        const data = row?.data ?? props.node.data
        return (
          <AssistantStepView
            key={id}
            {...props}
            node={{ ...props.node, data }}
            groupPart={id === step ? props.groupPart : 'response'}
            overrides={row?.overrides}
          />
        )
      })}
    </>
  )
}

const noPresentation = () => false

/**
 * Registration entry: one boundary around the whole view, so a bug in the
 * renderer degrades to plain text instead of removing the reply.
 */
const RegisteredAssistantView = memo(function RegisteredAssistantView(props: ChatNodeViewProps): React.ReactElement {
  const data = props.node.data
  const canLink =
    data.status === 'settled' &&
    data.finalNode?.messageId &&
    props.groupPart !== 'reasoning' &&
    data.blocks.some(block => block?.kind === 'text' && /(?:```|~~~)[ \t]*genui/i.test(block.text))
  return (
    <RenderBoundary fallback={<PlainReply blocks={props.node.data.blocks} />}>
      <HostUiProvider value={hostUi}>
        {canLink && props.useChat ? (
          <LinkedReply {...props} useChat={props.useChat} />
        ) : (
          <AssistantStepView {...props} />
        )}
      </HostUiProvider>
    </RenderBoundary>
  )
})

export { RegisteredAssistantView }
