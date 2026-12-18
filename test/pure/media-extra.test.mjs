import assert from 'node:assert/strict'
import test from 'node:test'
import { lintGenUiSource, parseGenUi } from './out/pure.mjs'

const photo = { src: './scene.png', thumbnail: '/thumb.png', alt: '街景' }
const cue = { time: 0.25, text: '简介' }
const audio = { type: 'audio', src: 'https://media.example/audio.mp3', waveform: [0, 0.3, 1] }
const video = { type: 'video', src: '/play.mp4', captions: [cue, { time: 3600, text: '尾声' }] }
const gallery = { type: 'gallery', items: [photo] }

function reject(item) {
  const json = JSON.stringify({ components: [item] })
  assert.equal(lintGenUiSource(json).ok, false, json)
  const parsed = parseGenUi(json)
  if (parsed.ok) assert.equal(parsed.block.components.length, 0, json)
}

test('media: retain normalized samples, thumbnail URLs and caption timestamps', () => {
  const components = [gallery, audio, video]
  const json = JSON.stringify({ components })
  const report = lintGenUiSource(json)
  assert.equal(report.ok, true, JSON.stringify(report.errors))
  assert.deepEqual(parseGenUi(json).block.components, components)
})

test('media: the same URL policy covers playback, thumbnails and full images', () => {
  for (const src of [
    'javascript:alert(1)',
    'file:///private',
    'data:image/svg+xml,x',
    'blob:https://example.org/x',
    '//other.example',
    '/\\other.example',
    './/other.example',
    '/\n/other.example',
    'https://user:pass@other.example/x',
    'http:///other.example',
    'https://example.org:99999/a',
    'https://example.org\\@other.example/a',
    `/${'a'.repeat(2048)}`,
  ]) {
    reject({ ...video, src })
    reject({ ...audio, src })
    reject({ ...gallery, items: [{ ...photo, src }] })
    reject({ ...gallery, items: [{ ...photo, thumbnail: src }] })
  }
})

test('media: reject empty galleries, autoplay fields, invalid samples and ambiguous cue order', () => {
  for (const items of [[], [{ ...photo, alt: '  ' }], [{ ...photo, href: '/x' }], Array(25).fill(photo)]) {
    reject({ ...gallery, items })
  }
  for (const waveform of [[0], [0, -0.01], [0, 1.01], [0, '1'], Array(513).fill(0)]) reject({ ...audio, waveform })
  for (const captions of [
    [],
    [cue, cue],
    [cue, { ...cue, time: 0 }],
    [{ ...cue, time: -1 }],
    [{ ...cue, text: '' }],
    Array.from({ length: 201 }, (_, time) => ({ ...cue, time })),
  ]) {
    reject({ ...video, captions })
  }
  reject({ ...video, autoplay: true })
  reject({ ...audio, preload: 'auto' })
})
