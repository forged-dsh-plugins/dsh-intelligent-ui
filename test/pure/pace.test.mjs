import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPacer } from './out/pure.mjs'

/** Fake clock plus a timer queue, so pacing is tested without real time. */
function fixture() {
  let time = 0
  const timers = new Map()
  let nextId = 1
  const emitted = []
  const pacer = createPacer({
    interval: 80,
    initial: 'a',
    emit: value => emitted.push(value),
    now: () => time,
    setTimeout: (handler, ms) => {
      const id = nextId++
      timers.set(id, { handler, at: time + ms })
      return id
    },
    clearTimeout: id => { timers.delete(id) },
  })
  const advance = ms => {
    time += ms
    for (const [id, timer] of [...timers]) {
      if (timer.at <= time) {
        timers.delete(id)
        timer.handler()
      }
    }
  }
  return { pacer, emitted, advance, pending: () => timers.size }
}

test('pacer emits the first value immediately', () => {
  const { pacer, emitted } = fixture()
  pacer.push('b')
  assert.deepEqual(emitted, ['b'])
})

test('pacer coalesces a burst into one trailing emit with the newest value', () => {
  const { pacer, emitted, advance, pending } = fixture()
  pacer.push('b')
  pacer.push('c')
  pacer.push('d')
  assert.deepEqual(emitted, ['b'], 'only the first push may emit inside the interval')
  assert.equal(pending(), 1, 'a single trailing timer should be scheduled')
  advance(80)
  assert.deepEqual(emitted, ['b', 'd'], 'the trailing emit carries the newest value')
})

test('pacer drops a duplicate value', () => {
  const { pacer, emitted, advance } = fixture()
  pacer.push('b')
  advance(100)
  pacer.push('b')
  advance(100)
  assert.deepEqual(emitted, ['b'])
})

test('flush delivers the pending value at once and cancels the timer', () => {
  const { pacer, emitted, pending } = fixture()
  pacer.push('b')
  pacer.push('c')
  pacer.flush()
  assert.deepEqual(emitted, ['b', 'c'])
  assert.equal(pending(), 0)
})

test('cancel drops a pending value', () => {
  const { pacer, emitted, advance, pending } = fixture()
  pacer.push('b')
  pacer.push('c')
  pacer.cancel()
  assert.equal(pending(), 0)
  advance(500)
  assert.deepEqual(emitted, ['b'])
})

test('interval zero emits every push', () => {
  const emitted = []
  const pacer = createPacer({ interval: 0, initial: 0, emit: value => emitted.push(value) })
  pacer.push(1)
  pacer.push(2)
  pacer.push(3)
  assert.deepEqual(emitted, [1, 2, 3])
})

test('current reports the last emitted value', () => {
  const { pacer, advance } = fixture()
  pacer.push('b')
  pacer.push('c')
  advance(80)
  assert.equal(pacer.current, 'c')
})
