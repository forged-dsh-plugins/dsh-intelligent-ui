import test from 'node:test'
import assert from 'node:assert/strict'
import { createSettingsStore, isUiMode } from './out/pure.mjs'

function json(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

/** A fake server with manually released responses so races can be staged. */
function fakeServer(initial = 'active') {
  let stored = initial
  const pending = []
  const log = []
  const fetch = (_url, init) =>
    new Promise(resolve => {
      const method = init?.method ?? 'GET'
      const body = init?.body === undefined ? undefined : JSON.parse(init.body)
      log.push({ method, body })
      pending.push({
        method,
        body,
        ok: () => {
          if (method === 'PUT') stored = body.mode
          resolve(json(200, { mode: stored }))
        },
        fail: status => resolve(json(status, { error: 'disk full' })),
        okWith: value => resolve(json(200, { mode: value })),
      })
    })
  return { fetch, pending, log, set: v => (stored = v), get: () => stored }
}

const tick = () => new Promise(resolve => setImmediate(resolve))

function make(server, extra = {}) {
  let clock = 0
  const store = createSettingsStore({ fetch: server.fetch, endpoint: '/x', now: () => clock, ...extra })
  return { store, advance: ms => (clock += ms) }
}

test('isUiMode accepts only the three modes', () => {
  assert.ok(isUiMode('active') && isUiMode('moderate') && isUiMode('off'))
  assert.ok(!isUiMode('on') && !isUiMode(undefined) && !isUiMode(null))
})

test('load: no mode is shown until the server answered', async () => {
  const server = fakeServer('moderate')
  const { store } = make(server)
  assert.equal(store.getSnapshot().mode, null)
  const first = store.load()
  const second = store.load()
  assert.equal(store.getSnapshot().load, 'loading')
  assert.equal(server.pending.length, 1)
  server.pending[0].ok()
  await Promise.all([first, second])
  assert.equal(store.getSnapshot().mode, 'moderate')
  assert.equal(store.getSnapshot().load, 'ready')
})

test('load failure surfaces an error and can be retried', async () => {
  const server = fakeServer()
  const { store } = make(server)
  const run = store.load()
  server.pending[0].fail(500)
  await run
  assert.equal(store.getSnapshot().load, 'error')
  assert.equal(store.getSnapshot().mode, null)
  assert.equal(store.getSnapshot().loadError, 'disk full')
  const again = store.load()
  server.pending[1].ok()
  await again
  assert.equal(store.getSnapshot().mode, 'active')
})

test('setMode before the first load is ignored', async () => {
  const server = fakeServer()
  const { store } = make(server)
  store.setMode('off')
  assert.equal(server.log.length, 0)
})

test('setMode is optimistic, then confirmed by the server', async () => {
  const server = fakeServer()
  const { store } = make(server)
  const run = store.load()
  server.pending[0].ok()
  await run
  store.setMode('off')
  assert.equal(store.getSnapshot().mode, 'off')
  assert.equal(store.getSnapshot().saving, true)
  await tick()
  assert.deepEqual(server.log[1], { method: 'PUT', body: { mode: 'off' } })
  server.pending[1].ok()
  await tick()
  assert.equal(store.getSnapshot().saving, false)
  assert.equal(store.getSnapshot().mode, 'off')
})

test('rapid choices keep one write in flight and send only the newest', async () => {
  const server = fakeServer()
  const { store } = make(server)
  const run = store.load()
  server.pending[0].ok()
  await run
  store.setMode('moderate')
  store.setMode('off')
  store.setMode('active')
  store.setMode('off')
  await tick()
  assert.equal(server.log.filter(entry => entry.method === 'PUT').length, 1)
  assert.equal(store.getSnapshot().mode, 'off')
  server.pending[1].ok()
  await tick()
  await tick()
  const puts = server.log.filter(entry => entry.method === 'PUT')
  assert.deepEqual(puts.map(entry => entry.body.mode), ['moderate', 'off'])
  server.pending[2].ok()
  await tick()
  assert.equal(store.getSnapshot().saving, false)
  assert.equal(server.get(), 'off')
})

test('failed write rolls back to the stored value and refetches', async () => {
  const server = fakeServer('active')
  const { store } = make(server)
  const run = store.load()
  server.pending[0].ok()
  await run
  store.setMode('off')
  await tick()
  server.pending[1].fail(500)
  await tick()
  await tick()
  assert.equal(store.getSnapshot().mode, 'active')
  assert.equal(store.getSnapshot().saving, false)
  assert.equal(store.getSnapshot().saveError, 'disk full')
  assert.equal(server.log[2].method, 'GET')
  server.pending[2].ok()
  await tick()
  assert.equal(store.getSnapshot().mode, 'active')
})

test('a stale GET landing during a write does not overwrite the choice', async () => {
  const server = fakeServer('active')
  const { store, advance } = make(server)
  const first = store.load()
  server.pending[0].ok()
  await first
  advance(10_000)
  const refresh = store.refresh()
  assert.equal(server.pending.length, 2)
  store.setMode('off')
  await tick()
  server.pending[1].okWith('active')
  await refresh
  assert.equal(store.getSnapshot().mode, 'off')
  server.pending[2].ok()
  await tick()
  assert.equal(store.getSnapshot().mode, 'off')
})

test('refresh respects the minimum gap unless forced and skips while writing', async () => {
  const server = fakeServer()
  const { store, advance } = make(server)
  const first = store.load()
  server.pending[0].ok()
  await first
  await store.refresh()
  assert.equal(server.log.length, 1)
  advance(5_000)
  const second = store.refresh()
  server.pending[1].okWith('moderate')
  await second
  assert.equal(store.getSnapshot().mode, 'moderate')
  const forced = store.refresh(true)
  assert.equal(server.log.length, 3)
  server.pending[2].ok()
  await forced
})

test('failed refresh after a success keeps the known value quietly', async () => {
  const server = fakeServer('moderate')
  const { store, advance } = make(server)
  const first = store.load()
  server.pending[0].ok()
  await first
  advance(10_000)
  const again = store.refresh()
  server.pending[1].fail(503)
  await again
  assert.equal(store.getSnapshot().mode, 'moderate')
  assert.equal(store.getSnapshot().load, 'ready')
  assert.equal(store.getSnapshot().loadError, null)
})

function channelStore(server, initial) {
  const created = {
    postMessage: msg => (created.sent = msg),
    close: () => (created.closed = true),
    onmessage: null,
  }
  let activity
  let stopped = false
  const made = make(server, {
    createChannel: () => created,
    subscribeActivity: cb => {
      activity = cb
      return () => (stopped = true)
    },
  })
  return { ...made, created, activity: () => activity(), stopped: () => stopped }
}

test('cross-tab: a broadcast triggers an authoritative GET, it is not trusted as the value', async () => {
  const server = fakeServer('active')
  const { store, created } = channelStore(server)
  store.retain()
  const first = store.load()
  server.pending[0].ok()
  await first
  created.onmessage({ data: { mode: 'off' } })
  assert.equal(store.getSnapshot().mode, 'active')
  await tick()
  assert.equal(server.log.length, 2)
  server.set('off')
  server.pending[1].ok()
  await tick()
  assert.equal(store.getSnapshot().mode, 'off')
  created.onmessage({ data: { mode: 'bogus' } })
  created.onmessage({ data: null })
  await tick()
  assert.equal(server.log.length, 2)
})

test('cross-tab: a GET that started before the broadcast cannot overwrite it', async () => {
  const server = fakeServer('active')
  const { store, created, advance } = channelStore(server)
  store.retain()
  const first = store.load()
  server.pending[0].ok()
  await first
  advance(10_000)
  const stale = store.refresh()
  assert.equal(server.pending.length, 2)
  created.onmessage({ data: { mode: 'off' } })
  server.set('off')
  // the early GET answers with the old value, after the other tab already saved
  server.pending[1].okWith('active')
  await stale
  await tick()
  assert.equal(store.getSnapshot().mode, 'active')
  assert.equal(server.pending.length, 3)
  server.pending[2].ok()
  await tick()
  assert.equal(store.getSnapshot().mode, 'off')
})

test('cross-tab: a broadcast during our own write is ignored, the write response wins', async () => {
  const server = fakeServer('active')
  const { store, created } = channelStore(server)
  store.retain()
  const first = store.load()
  server.pending[0].ok()
  await first
  store.setMode('moderate')
  await tick()
  created.onmessage({ data: { mode: 'off' } })
  await tick()
  assert.equal(server.log.length, 2)
  server.pending[1].ok()
  await tick()
  assert.equal(store.getSnapshot().mode, 'moderate')
})

test('cross-tab: activity triggers refresh, save announces, release closes', async () => {
  const server = fakeServer('active')
  const { store, created, advance, activity, stopped } = channelStore(server)
  const release = store.retain()
  const first = store.load()
  server.pending[0].ok()
  await first
  advance(10_000)
  activity()
  assert.equal(server.log.length, 2)
  server.pending[1].okWith('moderate')
  await tick()
  assert.equal(store.getSnapshot().mode, 'moderate')
  store.setMode('active')
  await tick()
  server.pending[2].ok()
  await tick()
  assert.deepEqual(created.sent, { mode: 'active' })
  release()
  assert.equal(created.closed, true)
  assert.equal(stopped(), true)
})

test('malformed server payload is rejected', async () => {
  const server = fakeServer()
  const { store } = make(server)
  const run = store.load()
  server.pending[0].okWith('weird')
  await run
  assert.equal(store.getSnapshot().load, 'error')
})
