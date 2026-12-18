import { scanFences, type Fence } from '../../protocol/fences'
import { REPAIR_SOURCE, type RepairSource } from '../repair'
import type { AssistantChatData, ContextNotice } from './types'

/** Overlay fences by original text-block index and offset, without rewriting Markdown or session history. */
export type Overrides = Map<number, Map<number, Fence | null>>
interface Row {
  data: AssistantChatData
  slots: Array<{ block: number; fence: Fence }>
  overrides: Overrides
}

function row(data: AssistantChatData): Row {
  const slots = data.blocks.flatMap((entry, block) =>
    entry?.kind === 'text'
      ? scanFences(entry.text)
          .filter(fence => fence.lang === 'genui')
          .map(fence => ({ block, fence }))
      : [],
  )
  return { data, slots, overrides: new Map() }
}

function put({ overrides }: Row, slot: Row['slots'][number], value: Fence | null): void {
  let offsets = overrides.get(slot.block)
  if (!offsets) overrides.set(slot.block, (offsets = new Map()))
  offsets.set(slot.fence.start, value)
}

/** Only pair a confirmed notice with its immediately following, durable answer.
 * Missing pages or ambiguous answers leave the new card at its own position. */
export function repairRows(turn: number, steps: readonly AssistantChatData[], notices: readonly ContextNotice[]) {
  const rows = new Map<number, Row>()
  const parents = new Map<number, number>()
  for (const notice of [...notices].reverse()) {
    if (notice.source.kind !== REPAIR_SOURCE) continue
    const source = notice.source as RepairSource
    if (source.turn !== turn || !Array.isArray(source.fences) || !source.fences.length) continue
    const before = steps.find(step => step.turn === turn && step.step === source.step)
    const after = steps.find(step => step.turn === turn && step.step === source.step + 1)
    if (
      before?.status !== 'settled' ||
      after?.status !== 'settled' ||
      !after.finalNode?.messageId ||
      !before.finalNode?.messageId ||
      before.finalNode.messageId !== source.messageId ||
      before.finalNode.seq >= notice.seq ||
      notice.seq >= after.finalNode.seq ||
      after.blocks.some(entry => entry?.kind === 'tool-call')
    )
      continue
    const original = rows.get(before.step) ?? row(before)
    const correction = rows.get(after.step) ?? row(after)
    if (
      source.fences.length !== correction.slots.length ||
      new Set(source.fences).size !== source.fences.length ||
      source.fences.some(n => !Number.isInteger(n) || !original.slots[n - 1])
    )
      continue
    // Newest first: a successful second attempt follows the first attempt home.
    for (const [i, slot] of correction.slots.entries()) {
      const target = original.slots[source.fences[i]! - 1]!
      const replacement = correction.overrides.get(slot.block)?.get(slot.fence.start) ?? slot.fence
      put(original, target, replacement)
      put(correction, slot, null)
    }
    rows.set(before.step, original)
    rows.set(after.step, correction)
    parents.set(after.step, before.step)
  }
  return { rows, parents }
}
