import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi } from './out/view.mjs'

const render = item => renderGenUi(JSON.stringify({ components: [item] }))

test('media: gallery discloses both origins without loading or exposing signed URLs', () => {
  const html = render({
    type: 'gallery',
    items: [{ src: 'https://full.example/a?secret=abc', thumbnail: 'https://small.example/a', alt: '场景' }],
  })
  assert.match(html, /加载图片/)
  assert.match(html, /full\.example/)
  assert.match(html, /small\.example/)
  assert.doesNotMatch(html, /secret|<img|<source|href=/i)
})

test('media: playback remains opt-in, transcripts and supplied samples work offline', () => {
  for (const type of ['audio', 'video']) {
    const html = render({ type, src: '/assets/media', captions: [{ time: 3601, text: '<b>字幕</b>' }] })
    assert.match(html, /加载(音频|视频)/)
    assert.match(html, /1:00:01/)
    assert.match(html, /&lt;b&gt;字幕/)
    assert.doesNotMatch(html, /<audio|<video|<source|<track|autoplay|media-wave/i)
  }
  const html = render({ type: 'audio', src: './recording', waveform: [0, 0.4, 1] })
  assert.match(html, /dsh-genui-media-wave/)
  assert.equal(html.match(/<rect /g)?.length, 3)
  assert.match(html, /height="0"/)
})
