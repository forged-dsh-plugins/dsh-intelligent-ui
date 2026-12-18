import assert from 'node:assert/strict'
import test from 'node:test'
import { cardStorageKey, createCardStore } from './out/pure.mjs'

const scope = { sessionId: 'private-session', messageId: 'private-message', blockIndex: 0, fenceStart: 17 }
const code = '{"id":"model-picked","type":"input","stateKey":"name","label":"private-label"}'

function memory() {
  const rows = new Map()
  return {
    rows,
    getItem: key => rows.get(key) ?? null,
    setItem: (key, value) => rows.set(key, value),
    removeItem: key => rows.delete(key),
  }
}

function makeCard() {
  const first = { text: 'private-task', state: 'done' }
  const second = { ...first }
  const store = createCardStore([
    { type: 'input', stateKey: 'private-field' },
    { type: 'checkbox', stateKey: 'flag' },
    { type: 'slider', stateKey: 'amount' },
    {
      type: 'accordion',
      items: [first, second].map(task => ({
        components: [{ type: 'section', components: [{ type: 'plan', items: [{ tasks: [task] }] }] }],
      })),
    },
  ])
  return { first, second, store }
}

test('card keys require durable host identity and include the original slot and effective code', async () => {
  const key = await cardStorageKey(scope, code)
  assert.match(key, /^dsh-genui:card:v1:[0-9a-f]{64}$/)
  assert.equal(await cardStorageKey({ ...scope, id: 'other-model-id' }, code), key)
  assert.notEqual(await cardStorageKey(scope, code + ' '), key)
  for (const change of [{ sessionId: 's' }, { messageId: 'm' }, { blockIndex: 1 }, { fenceStart: 18 }]) {
    assert.notEqual(await cardStorageKey({ ...scope, ...change }, code), key)
  }
  for (const change of [{ sessionId: '' }, { messageId: ' ' }, { blockIndex: -1 }, { fenceStart: undefined }]) {
    assert.equal(await cardStorageKey({ ...scope, ...change }, code), null)
  }
  assert.equal(await cardStorageKey(undefined, code), null)
})

test('card values are opt-in, restore only declared inputs and independent plan ticks, and can be erased', () => {
  const tab = memory()
  const { first, second, store } = makeCard()
  store.connect(tab, 'card')
  store.setValue('private-field', 'changed')
  store.setValue('flag', false)
  store.setValue('derived', 'not-a-control')
  store.setChecked(first, false)
  assert.equal(tab.rows.size, 0)
  assert.equal(store.isChecked(first), false)
  assert.equal(store.isChecked(second), true)
  store.enable()
  store.setValue('amount', 0)
  assert.doesNotMatch(tab.getItem('card'), /private|derived|not-a-control/)
  const reload = makeCard()
  reload.store.connect(tab, 'card')
  assert.equal(reload.store.getSnapshot().saving, true)
  assert.deepEqual(reload.store.getSnapshot().values, { 'private-field': 'changed', amount: 0, flag: false })
  assert.equal(reload.store.isChecked(reload.first), false)
  assert.equal(reload.store.isChecked(reload.second), true)
  reload.store.clear()
  assert.equal(reload.store.isChecked(reload.first), true)
  assert.deepEqual(reload.store.getSnapshot().values, {})
  reload.store.setValue('amount', 2)
  assert.equal(tab.rows.size, 0)
})

test('card edits during key derivation take precedence over restored input', () => {
  const tab = memory()
  const { store } = makeCard()
  store.setValue('private-field', '')
  store.enable()
  assert.equal(store.getSnapshot().saving, false)
  tab.setItem('saved', '[["before",true,null],[true,false]]')
  store.connect(tab, 'saved')
  assert.deepEqual(store.getSnapshot().values, { 'private-field': '', flag: true })
  assert.doesNotMatch(tab.getItem('saved'), /before/)
})

test('invalid edits stay in the draft while other controls are being saved', () => {
  const tab = memory()
  const { store } = makeCard()
  store.connect(tab, 'card')
  store.setValue('amount', 2)
  store.enable()
  store.setDraft('amount', '1234', 'out of bounds')
  store.setValue('flag', true)
  assert.doesNotMatch(tab.getItem('card'), /1234/)
  const reload = makeCard()
  reload.store.connect(tab, 'card')
  assert.deepEqual(reload.store.getSnapshot().values, { amount: 2, flag: true })
  store.clear()
  assert.equal(store.getSnapshot().drafts, undefined)
})

test('corruption and storage failures stay local and never include user content in the notice', () => {
  const tab = memory()
  const { store } = makeCard()
  tab.setItem('bad', '[["private",{},null],[true,false]]')
  store.connect(tab, 'bad')
  assert.ok(store.getSnapshot().error)
  assert.deepEqual(store.getSnapshot().values, {})
  assert.equal(store.getSnapshot().saving, false)
  store.clear()
  tab.setItem = () => {
    throw new Error('private')
  }
  store.enable()
  store.setValue('private-field', 'private')
  assert.equal(store.getSnapshot().values['private-field'], 'private')
  assert.doesNotMatch(store.getSnapshot().error, /private/)
  store.clear()
  assert.equal(store.getSnapshot().error, undefined)
})
