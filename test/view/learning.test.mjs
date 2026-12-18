import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi } from './out/view.mjs'

const render = (...components) => renderGenUi(JSON.stringify({ components }))

test('compare: highlight differing rows and filter unchanged rows after whitespace normalization', () => {
  const item = {
    type: 'compare',
    columns: ['甲', '乙', '丙'],
    rows: [
      { label: '容量', values: ['8', '8', '16'] },
      { label: '速度', values: ['快', '快', ' 快 '] },
    ],
  }
  const full = render(item)
  assert.match(full, /scope="col"/)
  assert.equal(full.match(/data-different="true"/g)?.length, 1)
  assert.match(full, /速度/)
  const filtered = render({ ...item, differencesOnly: true })
  assert.match(filtered, /仅看不同/)
  assert.match(filtered, /容量/)
  assert.doesNotMatch(filtered, /速度/)
  assert.match(render({ ...item, rows: item.rows.slice(1), differencesOnly: true }), /都相同/)
})

test('quiz: isolated radio groups and no revealed solution before the answer is checked', () => {
  const q = { question: '选择正确的结果', options: ['12', '13'], answer: 1, explanation: '隐藏的解析' }
  const quiz = { type: 'quiz', questions: [q, { ...q, question: '第二题' }] }
  const html = render(quiz, quiz)
  const groups = Array.from(html.matchAll(/type="radio"[^>]*name="([^"]+)"/g), match => match[1])
  assert.equal(groups.length, 4)
  assert.equal(groups[0], groups[1])
  assert.notEqual(groups[0], groups[2])
  assert.match(html, /disabled="">检查答案/)
  assert.doesNotMatch(html, /隐藏的解析|第二题|data-result=/)
})

test('flashcards: show just the first front and advertise keyboard navigation', () => {
  const html = render({
    type: 'flashcards',
    cards: [
      { front: '<input>', back: '答案' },
      { front: '后续', back: '背面内容' },
    ],
  })
  assert.match(html, /&lt;input&gt;/)
  assert.match(html, /aria-pressed="false"/)
  assert.match(html, /aria-keyshortcuts="ArrowRight"/)
  assert.doesNotMatch(html, /答案|后续|背面内容/)
})

test('walkthrough: reveal neither the hint nor the solution on first render', () => {
  const step = { title: '判断单位', solution: '换算结果' }
  const html = render({
    type: 'walkthrough',
    steps: [
      { ...step, hint: '单位提示' },
      { ...step, title: '最终结果' },
    ],
  })
  assert.match(html, /判断单位/)
  assert.match(html, /查看提示/)
  assert.match(html, /查看解答/)
  assert.doesNotMatch(html, /单位提示|换算结果|最终结果/)
  assert.doesNotMatch(render({ type: 'walkthrough', steps: [step] }), /查看提示|下一步/)
})
