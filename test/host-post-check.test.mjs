import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import * as bundle from '@forged-dsh-plugins/dsh-intelligent-ui'
import { registerPostCheck } from '../dist/dsh-bindings/host/post-check.js'

const text = text => ({ type: 'text', text })
const wrap = body => '```genui\n' + body + '\n```'
const invalid = wrap('{"type":"slider","stateKey":"budget","min":100,"max":20}')
const valid = wrap('{"type":"stat","value":"valid-private-content"}')

async function fixture() {
  let projection, listener
  const states = new WeakMap()
  await registerPostCheck({
    sessionProjections: {
      async register(def) {
        projection = def
        assert.equal(def.wire, undefined)
        return { stateOf: session => states.get(session) }
      },
    },
    on(name, handler) {
      assert.equal(name, 'agent/turn-stopping')
      listener = handler
    },
  })
  return function create(firstLiveSeq = 0) {
    const session = { firstLiveSeq }
    const sent = []
    const agent = {
      session,
      steer(message) {
        sent.push(message)
      },
    }
    states.set(session, projection.init())
    let seq = 0
    function append(type, data) {
      const state = projection.apply(states.get(session), { type, seq: seq++, data })
      // Checkpoint and rehydrate each event; the retry budget cannot depend on object identity.
      states.set(session, projection.stateSchema.parse(JSON.parse(JSON.stringify(state))))
    }
    function answer(step, content, extra = {}) {
      append('assistant/message', { turn: 1, step, message: { id: `message-${step}`, content }, ...extra })
    }
    function stop(turn = 1, signal = new AbortController().signal) {
      listener({ agent, turn, signal })
    }
    append('turn/start', { turn: 1 })
    return { append, answer, stop, sent }
  }
}

test('committed text only: return precise, bounded diagnostics once, not successful cards or reasoning', async () => {
  const { answer, stop, sent } = (await fixture())()
  answer(7, [text(valid), { type: 'reasoning', text: invalid }, text(invalid), text('~~~genui\n{}')])
  assert.equal(sent.length, 0)
  stop()
  stop()
  assert.equal(sent.length, 1)
  const [{ id, source, content }] = sent
  assert.ok(id)
  assert.equal(source.kind, 'dsh-genui:post-check')
  assert.deepEqual(source.fences, [2, 3])
  assert.equal(source.messageId, 'message-7')
  assert.match(content[0].text, /Fence 2 \/ slider \/ components\[0\]\.max \/ INVALID_RANGE .*20.*100/)
  assert.match(content[0].text, /Fence 3 .*UNCLOSED_FENCE/)
  assert.doesNotMatch(content[0].text, /valid-private-content|Fence 1 /)
})

test('two attempts per turn, even after checkpoint restoration, reset for the next turn', async () => {
  const { append, answer, stop, sent } = (await fixture())()
  for (let step = 1; step <= 4; step++) {
    answer(step, [text(invalid)])
    stop()
    if (sent[step - 1]) append('user/message', sent[step - 1])
  }
  assert.deepEqual(
    sent.map(message => message.source.attempt),
    [1, 2],
  )
  append('turn/end', { turn: 1 })
  stop()
  append('turn/start', { turn: 2 })
  append('assistant/message', { turn: 2, step: 1, message: { id: 'new', content: [text(invalid)] } })
  stop(2)
  assert.equal(sent.length, 3)
  assert.equal(sent[2].source.attempt, 1)
})

test('skip aborted, interrupted, tool and historical messages, ignore other sessions and turns', async () => {
  const create = await fixture()
  const a = create(),
    b = create(),
    replay = create(100)
  for (const item of [a, replay]) item.answer(1, [text(invalid)])
  a.stop(2)
  a.stop(1, AbortSignal.abort())
  b.stop()
  replay.stop()
  assert.equal(a.sent.length + b.sent.length + replay.sent.length, 0)
  b.answer(1, [text(invalid)], { interrupted: true })
  b.stop()
  b.answer(2, [text(invalid), { type: 'tool-call' }])
  b.stop()
  b.append('assistant/attempt', { turn: 1, step: 3 })
  b.stop()
  assert.equal(b.sent.length, 0)
  a.stop()
  assert.equal(a.sent.length, 1)
})

test('normal text, embedded examples, diagrams, warnings and successful corrections do not wake the model', async () => {
  const { answer, stop, sent, append } = (await fixture())()
  answer(1, [
    text('plain'),
    text('````md\n' + invalid + '\n````'),
    text('~~~drawio\n<x>\n~~~'),
    text(wrap('{"type":"stat","value":"{{absent}}"}')),
  ])
  stop()
  assert.equal(sent.length, 0)
  answer(2, [text(invalid)])
  stop()
  append('user/message', sent[0])
  answer(3, [text(valid)])
  stop()
  assert.equal(sent.length, 1)
})

test('very noisy input cannot create an unbounded steer', async () => {
  const { answer, stop, sent } = (await fixture())()
  answer(1, [text((wrap('{"type":"' + 'x'.repeat(1000) + '"}') + '\n').repeat(90))])
  stop()
  assert.ok(sent[0].content[0].text.length < 4000)
  assert.ok(sent[0].source.fences.length <= 12)
  for (const ordinal of sent[0].source.fences) assert.ok(sent[0].content[0].text.includes(`Fence ${ordinal} /`))
})

test('cap still holds when a pre-step middleware removes every notice before admission', async () => {
  const { answer, stop, sent } = (await fixture())()
  for (let step = 1; step <= 8; step++) {
    answer(step, [text(invalid)])
    stop()
  }
  assert.equal(sent.length, 2)
})

test(
  'installed DSH: Cordis, in-memory Session, projection, scoped dispatch and accepted plugin notice',
  { skip: !process.env.DSH_INSTALL_DIR },
  async t => {
    const load = createRequire(process.env.DSH_INSTALL_DIR + '/package.json')
    const { Context } = load('@deepseek-ai/cordis')
    const { SessionDataService, ArraySessionData } = load('@deepseek-ai/dsh-session-data')
    const { SessionProjectionRegistry } = load('@deepseek-ai/dsh-session-projection')
    const { Session } = load('@deepseek-ai/dsh-session-store')
    const { agentEvents } = load('@deepseek-ai/dsh-agent')
    const { createAssistantMessage } = load('@deepseek-ai/dsh-llm')
    const { buildSessionHeader, checkSessionLog } = load('@deepseek-ai/dsh-session')
    const ctx = new Context()
    const service = await ctx.plugin(SessionDataService)
    const projections = await ctx.plugin(SessionProjectionRegistry)
    t.after(async () => {
      await projections.dispose()
      await service.dispose()
    })
    const binding = await ctx.plugin(bundle)
    await new Promise(resolve => setImmediate(resolve))
    const log = checkSessionLog('genui', buildSessionHeader('genui'), [], 0, 'snapshot')
    const session = Session.fromData(new ArraySessionData(log, ctx.get('sessionData')), { mode: 'create' })
    const sent = []
    const events = agentEvents(ctx, {
      session,
      steer(message) {
        sent.push(message)
      },
    })
    session.append('turn/start', { turn: 1 })
    for (let step = 1; step <= 3; step++) {
      session.append('step/start', { turn: 1, step })
      if (step > 1) session.append('user/message', sent[step - 2], { surfaceOp: 'append' })
      const message = createAssistantMessage({
        content: [text(invalid)],
        source: { provider: 'fixture', model: 'test' },
      })
      session.append('assistant/message', { turn: 1, step, message, stream: [] }, { surfaceOp: 'append' })
      session.append('step/end', { turn: 1, step })
      await events.serial('agent/turn-stopping', { turn: 1, signal: new AbortController().signal })
      assert.equal(sent.length, Math.min(step, 2))
    }
    assert.equal(sent[1].source.attempt, 2)
    await binding.dispose()
    assert.equal(ctx.events.dispatch('serial', ['agent/turn-stopping', { agent: {} }]).length, 0)
  },
)
