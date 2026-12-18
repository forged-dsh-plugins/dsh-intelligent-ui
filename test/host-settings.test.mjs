import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises'
import { readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { SettingsStore } from '../dist/dsh-bindings/settings/persistence.js'
import { createSettingsHandler } from '../dist/dsh-bindings/host/routes/settings.js'
import { AUTHORIZE_ENDPOINT, BASE_PATH, SETTINGS_ENDPOINT } from '../dist/config/endpoints.js'
import { usageGuidance } from '../dist/dsh-bindings/host/guidance.js'
import { apply } from '../dist/dsh-bindings/host/index.js'
import { validateGenUiFence } from '../dist/post-check/index.js'
import { scanFences } from '../dist/protocol/fences.js'

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'genui-settings-test-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const path = join(directory, 'settings.json')
  const store = new SettingsStore(path)
  return { directory, path, store }
}

async function endpoint(t, store) {
  const server = createServer(createSettingsHandler(store))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const url = `http://127.0.0.1:${server.address().port}/dsh-genui/settings`
  return (body, headers = {}, method = 'PUT') => fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  })
}

test('default active, durable preference visible to new and existing stores', async t => {
  const { store, path } = await fixture(t)
  const other = new SettingsStore(path)
  assert.equal(store.get(), 'active')
  await store.set('moderate')
  assert.equal(other.get(), 'moderate')
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), { mode: 'moderate' })
  assert.equal((await stat(path)).mode & 0o777, 0o600)
  await other.set('off')
  assert.equal(store.get(), 'off')
  assert.equal(new SettingsStore(path).get(), 'off')
})

test('concurrent saves serialize, last acknowledged state survives reload', async t => {
  const { store } = await fixture(t)
  await Promise.all(['off', 'active', 'moderate', 'off'].map(mode => store.set(mode)))
  assert.equal(store.get(), 'off')
})

test('malformed persisted settings are surfaced, never silently become active', async t => {
  const { path, store } = await fixture(t)
  await writeFile(path, '{')
  assert.throws(() => store.get())
  await writeFile(path, JSON.stringify({ mode: 'always' }))
  assert.throws(() => store.get(), /Invalid/)
  await store.set('moderate')
  assert.equal(store.get(), 'moderate')
})

test('failed write does not poison future saves', async t => {
  const { directory } = await fixture(t)
  const blocked = join(directory, 'blocked')
  await writeFile(blocked, 'file')
  const store = new SettingsStore(join(blocked, 'settings.json'))
  await assert.rejects(store.set('off'))
  await rm(blocked)
  await mkdir(blocked)
  await store.set('moderate')
  assert.equal(store.get(), 'moderate')
})

test('GET/PUT API validates and persists the three allowed modes', async t => {
  const { store } = await fixture(t)
  const request = await endpoint(t, store)
  let response = await request(undefined, {}, 'GET')
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.deepEqual(await response.json(), { mode: 'active' })
  for (const mode of ['off', 'moderate', 'active']) {
    response = await request({ mode })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { mode })
    assert.equal(store.get(), mode)
  }
  for (const body of [{ mode: 'always' }, { mode: 'off', sessionId: 'anything' }, {}, [], null, '{']) {
    response = await request(body)
    assert.equal(response.status, 400)
  }
  assert.equal(store.get(), 'active')
})

test('settings API rejects cross-origin writes, wrong verbs and media types', async t => {
  const { store } = await fixture(t)
  const request = await endpoint(t, store)
  assert.equal((await request({ mode: 'off' }, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await request({ mode: 'off' }, { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await request({ mode: 'off' }, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await request(undefined, {}, 'DELETE')).status, 405)
  assert.equal((await request('x'.repeat(1025))).status, 413)
  assert.equal(store.get(), 'active')
})

test('read failure is reported to callers', async t => {
  const { path, store } = await fixture(t)
  await writeFile(path, '{')
  const request = await endpoint(t, store)
  assert.equal((await request(undefined, {}, 'GET')).status, 500)
})

test('active and moderate guidance contain real protocol, off contributes nothing', () => {
  assert.match(usageGuidance('active'), /无需等用户要求/)
  assert.match(usageGuidance('moderate'), /仅在用户明确要求/)
  assert.match(usageGuidance('active'), /\{\{key\}\}/)
  assert.match(usageGuidance('active'), /genui skill/)
  assert.match(usageGuidance('active'), /静态数据/)
  assert.equal(usageGuidance('off'), '')
})

test('host installs required dynamic literal context, skill, check tool, routes and disposers', async () => {
  const contexts = [], skills = [], tools = [], routes = [], disposers = []
  const hooks = [], installs = []
  const services = {
    sessionProjections: { async register(definition) { assert.equal(definition.key, 'dsh-genui:post-check'); return {} } },
    on(name) { hooks.push(name) },
    systemPrompt: { context(entry) { contexts.push(entry); return () => {} } },
    skills: { register(entry) { skills.push(entry); return () => {} } },
    tools: { register(entry) { tools.push(entry.name) } },
    webServer: { register(entry) { routes.push(entry); return () => {} } },
    effect(create) { disposers.push(create()) },
  }
  apply({ ...services, inject(_names, callback) { installs.push(callback(services)) } })
  await Promise.all(installs)
  assert.deepEqual(hooks, ['agent/turn-stopping'])
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].required, true)
  assert.equal(contexts[0].interpolate, false)
  assert.equal(typeof contexts[0].text, 'function')
  assert.equal(skills[0].name, 'genui')
  assert.ok(skills[0].content.includes('components'))
  assert.match(skills[0].content, /自动检查/)
  // The skill body is an index into a directory the model reads on demand, so
  // every relative link in every guide must resolve to a shipped file.
  assert.equal(skills[0].resourceBase.kind, 'directory')
  const base = skills[0].resourceBase.path
  async function guides(directory) {
    const entries = await readdir(directory, { withFileTypes: true })
    const files = await Promise.all(entries.map(entry => entry.isDirectory() ? guides(join(directory, entry.name)) : join(directory, entry.name)))
    return files.flat()
  }
  const files = await guides(base)
  assert.ok(files.length >= 12, `expected the split guides in ${base}, found ${files.length}`)
  assert.ok(files.includes(join(base, 'genui', 'post-check.md')))
  let links = 0, examples = 0
  for (const file of files.filter(path => path.endsWith('.md'))) {
    const text = await readFile(file, 'utf8')
    for (const fence of scanFences(text)) {
      if (fence.lang !== 'genui') continue
      const { report } = validateGenUiFence(fence)
      assert.deepEqual([...report.errors,...report.warnings], [], `${file} at ${fence.start}: ${JSON.stringify(report)}`)
      examples++
    }
    for (const [, target] of text.matchAll(/(?:\]\(|^\[[^\]]+\]:\s+)([^\s)#]+)(?:#[^\s)]*)?/gm)) {
      if (/^[a-z]+:/i.test(target)) continue
      links++
      await stat(join(file, '..', target))
    }
  }
  assert.ok(links >= 25, `expected the guides to cross-link, found ${links}`)
  assert.ok(examples >= 38, `expected component examples, found ${examples}`)
  assert.match(usageGuidance('active'), /可选预检/)
  assert.deepEqual(tools, ['genui_check'])
  assert.deepEqual(routes.map(({ kind, path }) => [kind, path]), [
    ['exact', SETTINGS_ENDPOINT], ['prefix', BASE_PATH], ['exact', AUTHORIZE_ENDPOINT],
  ])
  assert.ok(disposers.every(dispose => typeof dispose === 'function'))
})

test('a missing guide index disables only the skill and says why', async t => {
  const moved = join(fileURLToPath(new URL('../dist/agents/', import.meta.url)), 'README.md')
  const backup = await readFile(moved, 'utf8')
  await rm(moved)
  t.after(() => writeFile(moved, backup))
  const contexts = [], skills = [], tools = [], routes = []
  const services = {
    systemPrompt: { context(entry) { contexts.push(entry); return () => {} } },
    skills: { register(entry) { skills.push(entry); return () => {} } },
    tools: { register(entry) { tools.push(entry.name) } },
    webServer: { register(entry) { routes.push(entry); return () => {} } },
    effect(create) { create() },
  }
  const logged = []
  const original = console.error
  console.error = (...args) => logged.push(args.join(' '))
  t.after(() => { console.error = original })
  apply({ ...services, inject(names, callback) { if (names.every(name => name in services)) callback(services) } })
  assert.equal(skills.length, 0)
  assert.deepEqual(tools, ['genui_check'])
  assert.equal(contexts.length, 1)
  assert.equal(routes.length, 3)
  assert.ok(logged.some(line => line.includes('agent guide index missing')))
})
