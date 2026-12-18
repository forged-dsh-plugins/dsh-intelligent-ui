import type { GenUiBlock, GenUiComponent, StateValue } from '../../protocol/types'
import type { MarkdownLabels, Translate } from '../markdown-labels'

export interface BlockProps<T extends GenUiComponent['type']> {
  item: Extract<GenUiComponent, { type: T }>
  state: GenUiBlock['state']
}

export interface RenderContext {
  idPrefix: string
  state: GenUiBlock['state']
  setValue: (key: string, value: StateValue) => void
  t: Translate | undefined
  /** Complete markdown labels for the host MarkdownText. */
  labels: MarkdownLabels
  /** Whether the fence is still growing; diagrams debounce on it. */
  streaming: boolean
  /** Copy runs at once; send only opens the confirmation, never queues by itself. */
  requestAction: (action: 'send' | 'copy', text: string, label: string) => void
  pendingLabel: string | null
}

export interface ContextBlockProps<T extends GenUiComponent['type']> {
  item: Extract<GenUiComponent, { type: T }>
  context: RenderContext
}
