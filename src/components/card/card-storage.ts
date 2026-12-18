import type { GenUiBlock, GenUiComponent, PlanItem, StateValue } from '../../protocol/types'

/** Supplied only by the chat renderer. No field in a fence can choose a storage key. */
export interface CardScope {
  sessionId: string
  messageId: string
  blockIndex: number
  fenceStart: number
}

export async function cardStorageKey(scope: CardScope | undefined, code: string): Promise<string | null> {
  if (!scope || !code || !globalThis.crypto?.subtle) return null
  const { sessionId, messageId, blockIndex, fenceStart } = scope
  if (!sessionId?.trim() || !messageId?.trim()) return null
  if (![blockIndex, fenceStart].every(n => Number.isSafeInteger(n) && n >= 0)) return null
  const bytes = new TextEncoder().encode(JSON.stringify([sessionId, messageId, blockIndex, fenceStart, code]))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return `dsh-genui:card:v1:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`
}

type Task = NonNullable<PlanItem['tasks']>[number]
type CardSnapshot = {
  values: GenUiBlock['state']
  // Drafts never enter storage or the numeric expression evaluator.
  drafts?: Record<string, { value: string; error: string }>
  ticks: Record<number, boolean>
  saving: boolean
  available: boolean
  error?: string
}

// Use positions, not model-authored names, in storage. Two identical plans in
// different panels are distinct even when one panel is closed at mount time.
function indexInputs(components: GenUiComponent[]) {
  const fields = new Set<string>()
  const tasks = new Map<Task, number>()
  function visit(list: GenUiComponent[]) {
    for (const item of list) {
      if ('stateKey' in item) fields.add(item.stateKey)
      if (item.type === 'plan') {
        for (const phase of item.items) for (const task of phase.tasks ?? []) tasks.set(task, tasks.size)
      } else if ('components' in item) visit(item.components)
      else if (item.type === 'tabs' || item.type === 'accordion')
        for (const panel of item.items) visit(panel.components)
    }
  }
  visit(components)
  return { fields: [...fields], tasks }
}

type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** One store per fence. Only explicit edits, never interpolated text, prompts or source, can be written. */
export function createCardStore(components: GenUiComponent[]) {
  const { fields, tasks } = indexInputs(components)
  const listeners = new Set<() => void>()
  let target: { storage: TabStorage; key: string } | undefined
  let snapshot: CardSnapshot = { values: {}, ticks: {}, saving: false, available: false }

  function publish(next: CardSnapshot) {
    snapshot = next
    listeners.forEach(notify => notify())
  }

  function commit(next: CardSnapshot) {
    if (next.saving && target) {
      try {
        const values = fields.map(name => (Object.hasOwn(next.values, name) ? next.values[name] : null))
        const ticks = Array.from({ length: tasks.size }, (_, i) => next.ticks[i] ?? null)
        target.storage.setItem(target.key, JSON.stringify([values, ticks]))
        next = { ...next, error: undefined }
      } catch {
        next = { ...next, error: '无法保存最新修改，请检查浏览器的存储权限和剩余空间。' }
      }
    }
    publish(next)
  }

  function connect(storage: TabStorage, key: string) {
    if (target) return
    target = { storage, key }
    try {
      const raw = storage.getItem(key)
      if (raw === null) return publish({ ...snapshot, available: true })
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed) || parsed.length !== 2) throw new Error()
      const [values, ticks] = parsed
      if (
        !Array.isArray(values) ||
        !Array.isArray(ticks) ||
        values.length !== fields.length ||
        ticks.length !== tasks.size
      )
        throw new Error()
      const restored: Record<string, StateValue> = Object.create(null)
      const checked: Record<number, boolean> = {}
      fields.forEach((name, i) => {
        const value: unknown = values[i]
        if (value === null) return
        if (
          typeof value === 'string' ||
          typeof value === 'boolean' ||
          (typeof value === 'number' && Number.isFinite(value))
        )
          restored[name] = value
        else throw new Error()
      })
      ticks.forEach((value, i) => {
        if (value === null) return
        if (typeof value !== 'boolean') throw new Error()
        checked[i] = value
      })
      // Edits made before the asynchronous digest resolved take precedence.
      const next = {
        drafts: snapshot.drafts,
        values: { ...restored, ...snapshot.values },
        ticks: { ...checked, ...snapshot.ticks },
        available: true,
        saving: true,
      }
      if (Object.keys(snapshot.values).length || Object.keys(snapshot.ticks).length) commit(next)
      else publish(next)
    } catch {
      publish({ ...snapshot, error: '无法读取保存的内容，可以清除后重试。' })
    }
  }

  return {
    hasInputs: fields.length + tasks.size > 0,
    connect,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    getSnapshot: () => snapshot,
    enable() {
      if (target && snapshot.available) commit({ ...snapshot, saving: true })
    },
    clear() {
      if (!target) return
      try {
        target.storage.removeItem(target.key)
        publish({ values: {}, ticks: {}, available: true, saving: false })
      } catch {
        publish({ ...snapshot, error: '清除失败，请检查浏览器的存储权限。' })
      }
    },
    setDraft(key: string, value: string, error: string) {
      publish({ ...snapshot, drafts: { ...snapshot.drafts, [key]: { value, error } } })
    },
    setValue(key: string, value: StateValue) {
      const drafts = { ...snapshot.drafts }
      delete drafts[key]
      commit({ ...snapshot, drafts, values: { ...snapshot.values, [key]: value } })
    },
    isChecked(task: Task) {
      const index = tasks.get(task)
      return index === undefined ? task.state === 'done' : (snapshot.ticks[index] ?? task.state === 'done')
    },
    setChecked(task: Task, checked: boolean) {
      const index = tasks.get(task)
      if (index !== undefined) commit({ ...snapshot, ticks: { ...snapshot.ticks, [index]: checked } })
    },
  }
}
