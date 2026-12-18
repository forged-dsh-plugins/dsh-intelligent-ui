/** Durable pairing metadata. Only a plugin notice, never assistant text, can link two steps. */
export const REPAIR_SOURCE = 'dsh-genui:post-check'

export interface RepairSource {
  kind: typeof REPAIR_SOURCE
  form: 'notice'
  summary: string
  turn: number
  step: number
  messageId: string
  /** One-based GenUI fence positions, in requested reply order across all text blocks. */
  fences: number[]
  attempt: number
}
