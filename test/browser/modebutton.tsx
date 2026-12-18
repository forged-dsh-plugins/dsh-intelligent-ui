/**
 * Browser harness for the usage-preference button.
 *
 * Mounts two real UiModeButton instances (two "sessions") inside a mock
 * composer card that mimics the host's overlay anchor, replaces fetch with a
 * scripted server, then drives the DOM and records every check in #result.
 * Query: ?theme=dark|light, ?open=1 leaves the first popover open for a
 * screenshot, ?scenario=none skips the scripted run.
 */
import React from 'react'
import { createRoot } from 'react-dom/client'
import { UiModeButton } from '../../src/dsh-bindings/settings/UiModeButton'
import { settingsStore } from '../../src/dsh-bindings/settings/browser'
import { ensureStyles } from '../../src/styles'
import type { UsageMode as Mode } from '../../src/config/settings'

const params = new URLSearchParams(location.search)
const theme = params.get('theme') === 'dark' ? 'dark' : 'light'

const server = {
  stored: 'active' as Mode,
  failGet: false,
  failPut: false,
  log: [] as string[],
  delayMs: 20,
}

window.fetch = ((_url: string, init?: RequestInit) =>
  new Promise<Response>(resolve => {
    const method = init?.method ?? 'GET'
    const body = init?.body === undefined ? null : (JSON.parse(String(init.body)) as { mode: Mode })
    server.log.push(method + (body === null ? '' : ':' + body.mode))
    setTimeout(() => {
      const respond = (status: number, payload: unknown): void =>
        resolve({ ok: status < 300, status, json: async () => payload } as Response)
      if (method === 'GET') {
        if (server.failGet) respond(500, { error: 'get down' })
        else respond(200, { mode: server.stored })
        return
      }
      if (server.failPut) respond(500, { error: 'disk full' })
      else {
        server.stored = body?.mode ?? server.stored
        respond(200, { mode: server.stored })
      }
    }, server.delayMs)
  })) as typeof fetch

const darkVars = `
body[data-theme=light]{--dsw-alias-state-info-tertiary:rgba(77,107,254,.12)}
body[data-theme=dark]{background:#14161a;color:#e6e8eb;
--dsw-alias-label-primary:#e6e8eb;--dsw-alias-label-secondary:#a7adb5;--dsw-alias-label-tertiary:#7d848d;
--dsw-alias-bg-base:#14161a;--dsw-alias-bg-layer-1:#20242a;--dsw-alias-border-l1:#2c3138;--dsw-alias-border-l2:#3a414a;
--dsw-alias-interactive-bg-hover:rgba(255,255,255,.1);--dsw-alias-state-business-primary:#6f8cff;
--dsw-alias-state-info-tertiary:rgba(111,140,255,.2)}
.card{position:relative;margin:0 0 150px;width:640px;border:1px solid #d0d7de;border-radius:16px;padding:12px 16px;
background:var(--dsw-alias-bg-layer-1,#fff);box-sizing:border-box}
body[data-theme=dark] .card{border-color:#3a414a}
.text{min-height:40px;font-size:14px;opacity:.6}
/* mimics the host tool row: flex, gap 12, inline-size container */
.row{display:flex;align-items:center;gap:12px;container-type:inline-size;min-height:32px}
.row .left{display:flex;align-items:center;gap:12px;flex:1 1 auto;min-width:0;font-size:13px;opacity:.7}
.row .right{display:flex;align-items:center;gap:8px;flex:none}
.ctl{display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:13px;line-height:20px;
background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}
.send{width:32px;height:32px;border-radius:999px;border:0;background:#4d6bfe;color:#fff;font-size:16px}
`

function Card({ id }: { id: string }): React.ReactElement {
  return (
    <div className="card" id={id}>
      <div className="text">输入框（{id}）</div>
      <div className="row">
        <div className="left">
          <span>+</span>
          <span>附件</span>
        </div>
        <div className="right">
          <span className="ctl" id={`ref-${id}`}>Ultracode</span>
          <UiModeButton />
          <button className="send" type="button">↑</button>
        </div>
      </div>
    </div>
  )
}

function App(): React.ReactElement {
  return (
    <div style={{ padding: '260px 24px 24px' }}>
      <Card id="a" />
      <Card id="b" />
    </div>
  )
}

document.body.dataset.theme = theme
const style = document.createElement('style')
style.textContent = darkVars
document.head.appendChild(style)
ensureStyles()

const result = document.createElement('pre')
result.id = 'result'
document.body.appendChild(result)
const lines: string[] = []
let failed = 0
function check(name: string, ok: boolean, detail = ''): void {
  if (!ok) failed += 1
  lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || detail === '' ? '' : ' :: ' + detail}`)
}
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))
async function until(test: () => boolean, ms = 3000): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (test()) return true
    await sleep(25)
  }
  return test()
}
const triggers = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('.dsh-genui-mode-trigger')]
const texts = (): string[] => triggers().map(button => button.textContent ?? '')
const panel = (): HTMLElement | null => document.querySelector('.dsh-genui-mode-panel')

async function scenario(): Promise<void> {
  await sleep(120)
  check('two buttons mounted', triggers().length === 2, String(triggers().length))
  check('single GET shared by both buttons', server.log.filter(entry => entry === 'GET').length === 1, server.log.join(','))
  check('both show the loaded mode', texts().every(text => text === '界面 · 积极'), texts().join('|'))

  const first = triggers()[0]!
  first.click()
  await sleep(80)
  const ref = document.getElementById('ref-a')!.getBoundingClientRect()
  const pill = first.getBoundingClientRect()
  check('pill height matches the 20px-line-height control', Math.abs(pill.height - ref.height) <= 0.5 && pill.height === 24, `${pill.height} vs ${ref.height}`)
  check('pill is vertically aligned with the control', Math.abs(pill.top - ref.top) <= 0.5, `${pill.top} vs ${ref.top}`)
  check('popover opens above the trigger', (() => {
    const p = panel()
    return p !== null && p.getBoundingClientRect().bottom <= first.getBoundingClientRect().top + 1
  })())
  check('popover is right-aligned with the pill (opens upward-right)', (() => {
    const rect = panel()!.getBoundingClientRect()
    return Math.abs(rect.right - pill.right) <= 1
  })())
  check('popover is the topmost element at its centre (not clipped by the row)', (() => {
    const rect = panel()!.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    return hit !== null && panel()!.contains(hit)
  })())
  check('popover is inside the viewport', (() => {
    const rect = panel()?.getBoundingClientRect()
    return rect !== undefined && rect.top >= 0 && rect.left >= 0 && rect.right <= innerWidth
  })(), JSON.stringify(panel()?.getBoundingClientRect()))
  check('opening refetches (GET count 2)', server.log.filter(entry => entry === 'GET').length === 2, server.log.join(','))
  const radios = [...document.querySelectorAll<HTMLInputElement>('.dsh-genui-mode-panel input[type=radio]')]
  check('three radios, active checked', radios.length === 3 && radios[0]!.checked, String(radios.length))
  check('scope note shown', (panel()?.textContent ?? '').includes('对所有会话生效'))

  radios[2]!.click()
  await sleep(10)
  check('optimistic: both buttons show 关闭 before the server answers', texts().every(text => text === '界面 · 关闭'), texts().join('|'))
  await sleep(120)
  check('PUT sent once with off', server.log.filter(entry => entry === 'PUT:off').length === 1, server.log.join(','))
  check('server stored off', server.stored === 'off')

  // failed write rolls back
  server.failPut = true
  radios[1]!.click()
  await sleep(200)
  check('failed PUT rolls back to 关闭 on both', texts().every(text => text === '界面 · 关闭'), texts().join('|'))
  check('failure message shown in the open popover', (panel()?.textContent ?? '').includes('保存失败'), panel()?.textContent ?? '')
  server.failPut = false

  // Escape closes and returns focus
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await sleep(30)
  check('Escape closes the popover', panel() === null)
  check('focus returns to the trigger', document.activeElement === first)

  // outside pointerdown closes
  first.click()
  await sleep(60)
  check('reopens', panel() !== null)
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  await sleep(30)
  check('outside pointerdown closes', panel() === null)

  // another tab saves: broadcast triggers an authoritative GET
  server.stored = 'moderate'
  const before = server.log.filter(entry => entry === 'GET').length
  const other = new BroadcastChannel('dsh-genui-settings')
  other.postMessage({ mode: 'moderate' })
  await until(() => texts().every(text => text === '界面 · 适中'))
  other.close()
  const after = server.log.filter(entry => entry === 'GET').length
  check('broadcast from another tab refetches', after === before + 1, `${before}->${after}`)
  check('both buttons follow the other tab', texts().every(text => text === '界面 · 适中'), texts().join('|'))
}

async function boot(): Promise<void> {
  createRoot(document.getElementById('root')!).render(<App />)
  if (params.get('scenario') !== 'none') {
    await scenario()
  } else {
    await sleep(120)
  }
  if (params.get('open') === '1') {
    triggers()[0]!.click()
    await sleep(60)
  }
  // keep the public store reachable for debugging
  ;(window as unknown as { __store: unknown }).__store = settingsStore
  result.textContent = lines.join('\n') + `\nSUMMARY ${failed === 0 ? 'OK' : 'FAILED'} ${failed}`
  result.dataset.done = '1'
}

void boot()
