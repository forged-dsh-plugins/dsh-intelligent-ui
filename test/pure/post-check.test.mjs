import assert from 'node:assert/strict'
import test from 'node:test'
import { checkGenUiFence, lintGenUiSource, scanFences, splitFences } from './out/pure.mjs'

const divider = '{"components":[{"type":"divider"}]}'
const wrap = code => `\`\`\`genui\n${code}\n\`\`\``
const check = code => checkGenUiFence(scanFences(wrap(code))[0])

test('post-check: preview instructions inside an ordinary code block are never cards', () => {
  const sample = ['````markdown', wrap('not JSON'), '````'].join('\n')
  assert.equal(lintGenUiSource(sample).fences, 0)
  assert.equal(lintGenUiSource(sample).ok, true)
  const text = `${sample}\n${wrap(divider)}`
  assert.deepEqual(
    splitFences(text, ['genui']).map(part => part.kind),
    ['markdown', 'fence'],
  )
  assert.deepEqual(lintGenUiSource(text), check(divider))
})

test('post-check: CRLF and tilde fences preserve offsets, case folding and matching delimiters', () => {
  const text = ['header', '  ~~~~GenUI ', divider, ' ~~~~~', 'footer'].join('\r\n')
  const [card] = scanFences(text)
  assert.equal(card.start, 'header\r\n'.length)
  assert.equal(card.end, text.indexOf('footer'))
  assert.equal(card.code, divider + '\r\n')
  assert.equal(checkGenUiFence(card).ok, true)
  assert.deepEqual(lintGenUiSource(text), check(divider))
  for (const end of ['~~~', '````', '~~~~ note']) {
    const [unclosed] = scanFences(`~~~~genui\n${divider}\n${end}`)
    assert.equal(unclosed.closed, false)
    assert.equal(checkGenUiFence(unclosed).ok, false)
  }
})

test('post-check: a valid draft still needs an actual closing fence before display', () => {
  const draft = '```genui\n' + divider
  assert.equal(lintGenUiSource(draft).ok, true)
  const report = checkGenUiFence(scanFences(draft)[0])
  assert.equal(report.ok, false)
  assert.match(report.errors[0].message, /未闭合/)
})

test('post-check: empty or malformed bodies cannot render', () => {
  for (const body of ['', '  ', '[]', '{"components":[]}', '{"components":[null]}', '42', 'not JSON']) {
    const result = check(body)
    assert.equal(result.ok, false, body)
    assert.ok(result.errors[0].path && result.errors[0].message)
  }
  // Preflight stays tolerant of an empty component list in an unfinished draft.
  assert.equal(lintGenUiSource('{"components":[]}').ok, true)
})

test('post-check: reject the entire affected fence, not the neighbouring valid card', () => {
  const bad = '{"components":[{"type":"divider"},{"type":"stat","value":"1","lable":"x"}]}'
  const draft = `${wrap(bad)}\n${wrap(divider)}`
  const [invalid, valid] = scanFences(draft).map(checkGenUiFence)
  assert.equal(invalid.ok, false)
  assert.equal(invalid.errors[0].path, 'components[1].lable')
  assert.equal(valid.ok, true)
  assert.equal(lintGenUiSource(draft).errors[0].path, 'fence[1].components[1].lable')
})

test('post-check: warnings preserve a renderable card', () => {
  const report = check('{"components":[{"type":"stat","value":"{{missing}}"}]}')
  assert.equal(report.ok, true)
  assert.equal(report.warnings[0].path, 'components[0].value')
})

test('post-check: an extracted body is JSON, never another Markdown document', () => {
  const example = `\u2028\`\`\`genui\u2028not JSON\u2028\`\`\`\u2028`
  const body = JSON.stringify({ components: [{ type: 'markdown', text: example }] })
  assert.equal(check(body).ok, true)
  assert.deepEqual(lintGenUiSource(body), check(body))
  assert.equal(check(JSON.stringify(divider)).ok, false)
  assert.equal(checkGenUiFence({ ...scanFences(wrap(divider))[0], code: wrap(divider) }).ok, false)
})

test('post-check: an internal failure never permits display or aborts another check', () => {
  const depth = 20_000
  const body = `{"components":[{"type":"stat","value":${'['.repeat(depth)}0${']'.repeat(depth)}}]}`
  const report = check(body)
  assert.equal(report.ok, false)
  assert.ok(report.errors[0].message)
  assert.equal(check(divider).ok, true)
})
