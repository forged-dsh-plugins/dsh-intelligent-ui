import assert from 'node:assert/strict'
import test from 'node:test'
import { lintGenUiSource, parseGenUi } from './out/pure.mjs'

const compare = { type: 'compare', columns: ['甲', '乙'], rows: [{ label: '内存', values: ['8 GB', '16 GB'] }] }
const question = { question: '1 KiB 是多少字节？', options: ['1024', '1000'], answer: 0, explanation: '2 的 10 次方。' }
const flash = { front: 'KiB', back: '1024 字节' }
const step = { title: '换算单位', hint: '目标单位是字节', solution: '乘以 1024' }
const lint = item => lintGenUiSource(JSON.stringify({ components: [item] }))

test('learning: validation and parsing preserve each component and zero-based answers', () => {
  const components = [
    { ...compare, differencesOnly: true },
    { type: 'quiz', questions: [question] },
    { type: 'flashcards', title: '单位', cards: [flash] },
    { type: 'walkthrough', steps: [step] },
  ]
  const source = JSON.stringify({ components })
  assert.deepEqual(lintGenUiSource(source).errors, [])
  const parsed = parseGenUi(source)
  assert.ok(parsed.ok)
  assert.deepEqual(parsed.block.components, components)
})

test('compare: require distinct column names and one value per column', () => {
  assert.equal(lint({ ...compare, columns: ['甲', ' 甲 '] }).ok, false)
  const report = lint({ ...compare, columns: ['甲', '乙', '丙'] })
  assert.ok(report.errors.some(error => error.path === 'components[0].rows[0].values'))
  assert.equal(lint({ ...compare, differencesOnly: 'false' }).ok, false)
})

test('quiz: reject out-of-range indices, duplicate options and missing explanations', () => {
  for (const answer of [-1, 0.5, 2, '0']) {
    const report = lint({ type: 'quiz', questions: [{ ...question, answer }] })
    assert.ok(report.errors.some(error => error.path === 'components[0].questions[0].answer'))
  }
  for (const fields of [{ options: ['x', 'x '] }, { explanation: ' ' }, { extra: 1 }]) {
    assert.equal(lint({ type: 'quiz', questions: [{ ...question, ...fields }] }).ok, false)
  }
})

test('learning: bound collections and text and reject nested unknown keys', () => {
  for (const item of [
    { ...compare, rows: Array(25).fill(compare.rows[0]) },
    { type: 'quiz', questions: Array(21).fill(question) },
    { type: 'flashcards', cards: [] },
    { type: 'flashcards', cards: Array(41).fill(flash) },
    { type: 'flashcards', cards: [{ ...flash, back: 'x'.repeat(2001) }] },
    { type: 'walkthrough', steps: Array(21).fill(step) },
    { type: 'walkthrough', steps: [{ ...step, action: 'send' }] },
    { type: 'walkthrough', steps: [{ ...step, solution: '  ' }] },
  ])
    assert.equal(lint(item).ok, false, item.type)
})
