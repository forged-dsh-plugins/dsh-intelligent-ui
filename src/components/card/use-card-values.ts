import { createContext, useContext, useMemo, useSyncExternalStore } from 'react'
import type { GenUiBlock, StateValue } from '../../protocol/types'
import type { createCardStore } from './card-storage'

export const CardStoreContext = createContext<ReturnType<typeof createCardStore> | null>(null)

export function useCardStore() {
  const store = useContext(CardStoreContext)
  if (!store) throw new Error('Missing GenUiCard provider')
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  return { store, snapshot }
}

export function useCardValues(
  initial: GenUiBlock['state'],
): [GenUiBlock['state'], (key: string, value: StateValue) => void] {
  const { store, snapshot } = useCardStore()
  const values = useMemo(() => {
    const current = { ...initial, ...snapshot.values }
    for (const key of Object.keys(snapshot.drafts ?? {})) current[key] = '—'
    return current
  }, [initial, snapshot.values, snapshot.drafts])
  return [values, store.setValue]
}
