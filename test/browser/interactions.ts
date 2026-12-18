// Run against the same React components and fixtures we publish in the gallery.
const tick = () => new Promise(resolve => setTimeout(resolve, 30))
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
function get(selector: string) {
  const node = document.querySelector<HTMLElement>(selector)
  check(node, `Missing ${selector}`)
  return node
}
async function press(id: string, label: string) {
  const button = [...get('#' + id).querySelectorAll('button')].find(
    el => el.textContent?.trim() === label && el.getClientRects().length,
  )
  check(button && !button.disabled, `Unavailable ${id}: ${label}`)
  button.focus()
  button.click()
  await tick()
}
async function change(selector: string, value: string) {
  const input = get(selector)
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await tick()
}
async function checkSchematic() {
  const card = get('#schematic .gallery-card')
  const board = get('#schematic .dsh-genui-spatial-board')
  const canvas = get('#schematic .dsh-genui-spatial-canvas')
  const nodes = [...canvas.querySelectorAll<HTMLElement>('.dsh-genui-spatial-node')]
  const labels = [...canvas.querySelectorAll<HTMLElement>('.dsh-genui-spatial-edge')]
  function checkLayout() {
    check(canvas.querySelectorAll('g path').length === 5, 'missing schematic shafts')
    check(canvas.querySelectorAll('polygon').length === 5, 'missing arrowheads')
    const boxes = nodes.map(el => el.getBoundingClientRect())
    for (const el of labels) {
      check(
        getComputedStyle(el).visibility === 'visible' && el.scrollWidth <= el.clientWidth,
        `hidden ${el.textContent}`,
      )
      const r = el.getBoundingClientRect()
      check(
        boxes.every(b => b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom),
        `overlapping ${el.textContent} at ${board.clientWidth}`,
      )
      boxes.push(r)
    }
    const tip = canvas.querySelectorAll('polygon')[4].points.getItem(0)
    const dest = nodes[5].getBoundingClientRect()
    const origin = canvas.getBoundingClientRect()
    check(Math.abs(origin.left + tip.x - dest.left + 5) < 2, 'arrow did not follow target')
  }
  checkLayout()
  await press('schematic', '下一步')
  check(canvas.querySelectorAll('g[data-active=true]').length === 2, 'step did not highlight both branches')
  const target = nodes[5]
  const initial = target.style.left
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }))
  await tick()
  check(target.style.left !== initial, 'keyboard move failed')
  checkLayout()
  await press('schematic', '恢复位置')
  check(target.style.left === initial, 'node position did not reset')
  checkLayout()
  const resize = async (width: string) => {
    card.style.width = width
    // The gallery runs with a virtual clock, without guaranteed paint frames.
    window.dispatchEvent(new Event('resize'))
    await tick()
  }
  await resize('390px')
  check(board.clientWidth < 390 && board.scrollWidth > board.clientWidth, 'narrow board not contained')
  const select = get('#schematic select[aria-label="查看节点说明"]') as HTMLSelectElement
  select.value = '3'
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await tick()
  checkLayout()
  check(nodes[3].getBoundingClientRect().right < board.getBoundingClientRect().right, 'selected node offscreen')
  await resize('1017px')
  checkLayout()
  check(board.scrollWidth <= board.clientWidth + 1, 'wide board should not scroll')
  await resize('')
  checkLayout()
}

export async function checkInteractions() {
  await change('#computed input[type=range]', '20')
  check(get('#computed .dsh-genui-stat-value').textContent === '2 ms', 'computed value did not change')
  await press('computed', '查看表格')
  check(
    Math.abs(Number(get('#computed tbody tr:nth-child(2) td:last-child').textContent) - 3.3 * (1 - Math.exp(-0.5))) <
      1e-9,
    'chart values did not update',
  )
  await press('computed', '返回原图')
  await press('computed', '在此标签页保存')
  check(sessionStorage.length === 1, 'expected only the enabled card to save')
  await press('computed', '清除并重置')
  check(
    !Object.keys(sessionStorage).length && get('#computed .dsh-genui-stat-value').textContent === '1 ms',
    'clear did not reset',
  )
  await change('#fields input[type=number]', '11')
  check(get('#fields input[type=number]').getAttribute('aria-invalid') === 'true', 'accepted out-of-range input')
  await change('#fields input[type=number]', '6')
  get('#fields .dsh-genui-multiselect input').click()
  await tick()
  await press('fields', '全屏')
  check(get('#fields .dsh-genui-card').hasAttribute('data-expanded'), 'fullscreen failed')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  await tick()
  check(!get('#fields .dsh-genui-card').hasAttribute('data-expanded'), 'Escape did not close fullscreen')
  check((get('#fields input[type=number]') as HTMLInputElement).value === '6', 'lost input in fullscreen')
  get('#table tbody input').click()
  await tick()
  await press('table', '转为图表')
  get('#table .dsh-genui-chart')
  await press('table', '查看表格')
  await press('table', '追问')
  await press('table', '预览并确认')
  const text = get('#table .dsh-genui-confirm-text').textContent!
  check(text.includes('批 1') && !text.includes('批 2'), 'selection leaked unselected rows')
  check(document.activeElement === get('#table .dsh-genui-confirm-head'), 'confirmation did not receive focus')
  await press('table', '取消')
  get('#compare input').click()
  await tick()
  check(get('#compare tbody').children.length === 2, 'difference filter failed')
  get('#quiz input').click()
  await tick()
  await press('quiz', '检查答案')
  await press('quiz', '看源码')
  await press('quiz', '看界面')
  check(get('#quiz .dsh-genui-quiz-feedback').textContent?.includes('1024'), 'lost quiz progress')
  get('#flashcards .dsh-genui-flashcard').click()
  await tick()
  check(get('#flashcards .dsh-genui-flashcard').textContent?.includes('背面'), 'card did not flip')
  await press('walkthrough', '查看解答')
  get('#walkthrough .dsh-genui-step-solution')
  await checkSchematic()
  await press('map', '+')
  check(!document.querySelector('#gallery img,#audio audio,#video video'), 'media mounted without consent')
  get('#gallery .dsh-genui-media-consent button').click()
  await tick()
  get('#gallery .dsh-genui-gallery-nav button:last-child').click()
  await tick()
  check(
    get('#gallery .dsh-genui-gallery-main img').getAttribute('src') === '/gallery-green.svg',
    'gallery navigation failed',
  )
}
