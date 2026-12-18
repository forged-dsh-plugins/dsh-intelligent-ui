import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi } from './out/view.mjs'

test('standalone cards expose keyboard fullscreen but never enable persistence without host identity', () => {
  const html = renderGenUi(
    JSON.stringify({
      id: 'model-chosen-name',
      components: [
        { type: 'input', stateKey: 'name', label: '项目' },
        { type: 'plan', items: [{ label: '开发', tasks: [{ text: '检查', state: 'done' }, '提交'] }] },
      ],
    }),
  )
  assert.match(html, /<button[^>]*disabled=""[^>]*>在此标签页保存<\/button>/)
  assert.match(html, /<button[^>]*aria-expanded="false"[^>]*>全屏<\/button>/)
  assert.match(html, /1\/2 任务/)
  assert.doesNotMatch(html, /清除并重置|model-chosen-name|aria-modal/)
})

test('read-only cards do not show a save action', () => {
  const html = renderGenUi('{"type":"stat","label":"只读","value":"1"}')
  assert.match(html, /全屏查看此卡片/)
  assert.doesNotMatch(html, /在此标签页保存|清除并重置/)
})
