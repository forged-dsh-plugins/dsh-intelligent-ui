/**
 * Component gallery runner.
 *
 * Builds the gallery page, serves it next to the three lazy engines under the
 * same `/dsh-genui/` prefix the Host route uses, then screenshots every
 * specimen in both themes with headless Chromium.
 *
 *   CHROME=/path/to/chrome node test/browser/gallery.mjs
 *
 * Images land in document/assets/components/<theme>/<id>.png. Each shot is
 * cropped to its own specimen by `?shot=<id>`, so the files are independent
 * and a page can embed any subset of them.
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')
const outDir = path.join(root, 'document/assets/components')
const temp = mkdtempSync(path.join(tmpdir(), 'genui-gallery-'))

const chrome = [
  process.env.CHROME,
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`,
]
  .filter(Boolean)
  .find(candidate => existsSync(candidate))
if (chrome === undefined) {
  console.error('no chromium found; set CHROME')
  process.exit(2)
}

const measureOnly = process.argv.includes('--measure-only')
const only = process.argv.slice(2).filter(arg => !arg.startsWith('--'))

await build({
  configFile: false,
  root: here,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  resolve: {
    alias: {
      '@deepseek-ai/dsh-client-ui-primitives': fileURLToPath(new URL('../view/primitives-stub.tsx', import.meta.url)),
    },
  },
  logLevel: 'warn',
  build: {
    outDir: temp,
    emptyOutDir: true,
    target: 'es2022',
    minify: false,
    lib: { entry: path.join(here, 'gallery.tsx'), formats: ['iife'], name: 'Gallery', fileName: () => 'gallery.js' },
  },
})

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
}
const ENGINES = new Map([
  ['/dsh-genui/mermaid.mjs', path.join(root, 'dist/assets/mermaid.mjs')],
  ['/dsh-genui/katex.mjs', path.join(root, 'dist/assets/katex.mjs')],
  ['/dsh-genui/drawio/viewer.min.js', path.join(root, 'dist/assets/drawio/viewer.min.js')],
])
for (const file of ENGINES.values()) {
  if (!existsSync(file)) {
    console.error(`missing ${path.relative(root, file)}; run pnpm run build first`)
    process.exit(2)
  }
}
const sampleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="200"><rect width="480" height="200" rx="14" fill="#EEF4FF"/><rect x="60" y="60" width="120" height="80" rx="10" fill="#2563EB"/><rect x="220" y="60" width="120" height="80" rx="10" fill="#7C3AED" opacity=".7"/><rect x="140" y="130" width="200" height="10" rx="5" fill="#1F2328" opacity=".25"/><text x="240" y="40" text-anchor="middle" font-family="system-ui" font-size="18" fill="#1F2328">站内图片示意</text></svg>`

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://gallery.local')
  const send = (type, body) => {
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    response.end(body)
  }
  const engine = ENGINES.get(url.pathname)
  if (engine !== undefined) return send(TYPES[path.extname(engine)], readFileSync(engine))
  if (url.pathname === '/gallery-sample.svg') return send(TYPES['.svg'], sampleSvg)
  if (url.pathname === '/gallery-green.svg') return send(TYPES['.svg'], sampleSvg.replace('#2563EB','#168568').replace('#7C3AED','#EA8020'))
  if (url.pathname === '/' || url.pathname === '/gallery.html') {
    return send(
      TYPES['.html'],
      `<!doctype html><meta charset="utf-8"><title>gallery</title><div id="root"></div><script src="/gallery.js"></script>`,
    )
  }
  if (url.pathname === '/gallery.js') return send(TYPES['.js'], readFileSync(path.join(temp, 'gallery.js')))
  response.writeHead(404)
  response.end()
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`

function run(args, ready, limitMs = 30_000) {
  return new Promise(resolve => {
    const profile = mkdtempSync(path.join(temp, 'profile-'))
    const child = spawn(
      chrome,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--hide-scrollbars',
        '--allow-file-access-from-files',
        `--user-data-dir=${profile}`,
        ...args,
      ],
      { stdio: ['ignore', 'pipe', 'ignore'], detached: true },
    )
    let output = ''
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(limit)
      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch {
        /* already gone */
      }
      rmSync(profile, { recursive: true, force: true })
      resolve(output)
    }
    child.stdout.on('data', chunk => {
      output += chunk
      if (ready(output)) setTimeout(finish, 250)
    })
    child.on('exit', finish)
    const limit = setTimeout(finish, limitMs)
  })
}

// One DOM dump tells us the gallery is alive and how tall each specimen is.
const dump = await run(['--window-size=820,600', '--virtual-time-budget=20000', '--dump-dom', `${base}/?interactions`], text =>
  text.includes('</html>'),
)
if (!dump.includes('data-gallery-ready="true"') || !dump.includes('data-interactions="passed"')) {
  console.error('Gallery interaction checks failed: ' + (/<title>([^<]*)<\/title>/.exec(dump)?.[1] ?? dump.slice(-600)))
  server.close()
  rmSync(temp, { recursive: true, force: true })
  process.exit(1)
}
console.log('Gallery interaction checks passed')
const ids = [...new Set([...dump.matchAll(/data-shot="([^"]+)"/g)].map(match => match[1]))]
const wanted = process.argv.includes('--interactions-only') ? [] : ids.filter(id => only.length === 0 || only.includes(id))

// Shooting one specimen per page gives each image a tight, stable crop.
// The page reports its own content height in <title>. Layout depends on the
// viewport height (cards with diagrams size themselves from the box they get),
// so measure at the height the previous pass reported and repeat until the
// number stops moving; only then is the measured height the cropped height.
async function measure(theme, id) {
  let height = 1200
  for (let pass = 0; pass < 5; pass++) {
    const dump = await run(
      [
        `--window-size=800,${height}`,
        '--virtual-time-budget=15000',
        '--dump-dom',
        `${base}/?theme=${theme}&shot=${id}`,
      ],
      text => text.includes('</html>'),
    )
    const title = /<title>(gallery[^<]*)<\/title>/.exec(dump)?.[1]
    if (title?.startsWith('gallery broken')) throw new Error(`shot ${id} (${theme}) rendered an error card: ${title}`)
    const next = title === undefined ? undefined : /gallery (\d+)$/.exec(title)?.[1]
    if (next === undefined || !dump.includes('data-gallery-ready="true"'))
      throw new Error(`shot ${id} (${theme}) never became ready (title: ${title})`)
    if (Number(next) === height) return height
    height = Number(next)
  }
  throw new Error(`shot ${id} (${theme}) height never settled`)
}

if (!measureOnly) mkdirSync(outDir, { recursive: true })
let failed = 0
for (const theme of ['light', 'dark']) {
  if (!measureOnly) mkdirSync(path.join(outDir, theme), { recursive: true })
  for (const id of wanted) {
    const file = path.join(outDir, theme, `${id}.png`)
    const height = await measure(theme, id)
    if (measureOnly) {
      console.log(`measured ${id} (${theme}) ${height}px`)
      continue
    }
    // Only a run that will write may remove the previous image. Measuring
    // must never leave the gallery emptier than it found it.
    rmSync(file, { force: true })
    await run(
      [
        `--window-size=800,${Math.max(height + 8, 120)}`,
        '--virtual-time-budget=15000',
        `--screenshot=${file}`,
        `${base}/?theme=${theme}&shot=${id}`,
      ],
      () => existsSync(file) && statSync(file).size > 0,
    )
    const ok = existsSync(file) && statSync(file).size > 0
    if (!ok) failed++
    console.log(`${ok ? 'ok     ' : 'MISSING'} ${path.relative(root, file)}  ${height}px`)
  }
}

server.close()
rmSync(temp, { recursive: true, force: true })
console.log(`${wanted.length * 2 - failed} screenshots written, ${failed} missing`)
process.exit(failed === 0 ? 0 : 1)
