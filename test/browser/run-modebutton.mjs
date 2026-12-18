/**
 * Runs the UiModeButton browser harness in headless Chromium over file://.
 * No server and no automation library: the page drives itself and writes its
 * verdict into #result, which --dump-dom prints. Screenshots are taken for
 * light and dark, panel closed and open.
 *
 * Headless Chromium can linger after it has produced its output, so each run
 * is stopped as soon as the output (DOM text or screenshot file) is there.
 *
 *   CHROME=/path/to/chrome node test/browser/run-modebutton.mjs
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const chrome = [process.env.CHROME, `${process.env.HOME}/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome`]
  .filter(Boolean)
  .find(candidate => existsSync(candidate))
if (chrome === undefined) {
  console.error('no chromium found; set CHROME')
  process.exit(2)
}
const page = pathToFileURL(path.join(here, 'modebutton.html')).href
const shots = path.join(here, 'modebutton-shots')
mkdirSync(shots, { recursive: true })
const base = ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--hide-scrollbars', ]

/** Start chrome, resolve when `ready()` is true or after the limit, then kill it. */
function run(args, ready, limitMs = 60_000) {
  return new Promise(resolve => {
    const profile = mkdtempSync(path.join(tmpdir(), 'genui-chrome-'))
    const child = spawn(chrome, [...base, '--user-data-dir=' + profile, ...args], { stdio: ['ignore', 'pipe', 'ignore'], detached: true })
    let out = ''
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearInterval(timer)
      clearTimeout(limit)
      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch {
        /* already gone */
      }
      rmSync(profile, { recursive: true, force: true })
      resolve(out)
    }
    child.stdout.on('data', chunk => {
      out += chunk
    })
    child.on('exit', finish)
    const timer = setInterval(() => {
      if (ready(out)) setTimeout(finish, 300)
    }, 200)
    const limit = setTimeout(finish, limitMs)
  })
}

const dom = await run(
  ['--virtual-time-budget=15000', '--dump-dom', `${page}?theme=light`],
  text => text.includes('</html>'),
)
const match = /<pre id="result"[^>]*>([\s\S]*?)<\/pre>/.exec(dom)
if (match === null) {
  console.error('harness produced no result; DOM tail:\n' + dom.slice(-800))
  process.exit(1)
}
console.log(match[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))

for (const theme of ['light', 'dark']) {
  for (const open of [false, true]) {
    const out = path.join(shots, `${open ? 'open' : 'closed'}-${theme}.png`)
    rmSync(out, { force: true })
    const query = `theme=${theme}&scenario=none${open ? '&open=1' : ''}`
    await run(
      ['--window-size=760,660', '--virtual-time-budget=4000', `--screenshot=${out}`, `${page}?${query}`],
      () => existsSync(out) && statSync(out).size > 0,
    )
    console.log(`screenshot ${path.relative(process.cwd(), out)} ${existsSync(out) ? 'ok' : 'MISSING'}`)
  }
}
process.exit(/SUMMARY OK/.test(match[1]) ? 0 : 1)
