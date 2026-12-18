/**
 * The slice of the Harness Client plugin API this bundle uses.
 *
 * Structural types only: at runtime the page hands these objects in through
 * `window.__ModuleLoader__`. Nothing here imports a Harness Client package.
 */
import type { ReactNode } from 'react'
import type { SessionsService } from './runtime'

export interface SlotRegisterOptions {
  name: string
  key?: string
  locale?: string
  priority?: number
  order?: number
  inject?: () => Record<string, unknown>
  id?: string
}

export interface SlotsService {
  inject(owner: string, install: () => () => void): void
  register(options: SlotRegisterOptions, component: (props: never) => ReactNode): () => void
}

export interface ClientContext {
  slots: SlotsService
  sessions: SessionsService
  effect(create: () => () => void): void
}

/** Assistant content blocks as the chat node publishes them. */
export type AssistantBlock =
  | { kind: 'text'; text: string }
  | { kind: 'reasoning'; text: string }
  | { kind: 'image'; attachment: unknown }
  | { kind: 'tool-call'; callId: string; name: string; argsRaw: string }
  | { kind: 'other'; block: unknown }

export interface AssistantChatData {
  readonly status: 'running' | 'settled' | 'interrupted'
  readonly turn: number
  readonly step: number
  readonly blocks: readonly (AssistantBlock | undefined)[]
  readonly finalNode?: { readonly messageId?: string; readonly seq: number }
}

export interface ChatNode {
  readonly kind: string
  readonly data: AssistantChatData
  readonly location?: {
    readonly kind?: string
    readonly turn?: { readonly status?: string }
  }
}

export interface TurnProcessOwner {
  readonly foldable: boolean
  readonly open: boolean
  readonly spec: { readonly answerStep: number; readonly inlineReasoning: boolean }
  setOpen(open: boolean): void
}

export interface DisclosureHook {
  readonly expanded: boolean
  readonly setExpanded: (open: boolean) => void
  readonly toggle: () => void
}

export type UseDisclosure = () => DisclosureHook

export type UseGroupAction = (hidden: boolean, reveal: () => void) => React.RefObject<HTMLDivElement>

export interface ContextNotice {
  readonly seq: number
  readonly source: { kind: string }
}

interface Snapshot<T> {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => readonly T[]
}

interface ChatSnapshot {
  nodes: {
    turnDataSource(turn: number, kind: 'assistant-step'): Snapshot<AssistantChatData>
    turnDataSource(turn: number, kind: 'context'): Snapshot<ContextNotice>
  }
}

/** Props the keyed chat renderer receives from the page. */
export interface ChatNodeViewProps {
  node: ChatNode
  /** Viewed Session identity, used by interactive blocks to answer in place. */
  sessionId?: string
  groupPart?: string
  useChat?: <T>(selector: (snapshot: ChatSnapshot) => T) => T
  usePresentation?: <T>(selector: (policy: { foldedReplies: string }) => T) => T
  useDisclosure?: UseDisclosure
  useGroupAction?: UseGroupAction
  turnProcess?: TurnProcessOwner
  renderFactorySlot?: (name: string, owner: unknown, options: { fallback: ReactNode }) => ReactNode
  loadImage?: (attachment: unknown) => unknown
  t: (key: string, params?: Record<string, unknown>) => string
}
