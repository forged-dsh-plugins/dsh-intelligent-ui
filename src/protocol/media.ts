import { z } from 'zod'
import { safeImageSrc } from './values.js'

const absolute = z.url({ protocol: /^https?$/ })

// Check the raw spelling too: browsers strip control characters, treat backslashes
// as slashes and accept credentials or missing authorities in surprising ways.
const mediaSource = z
  .string()
  .min(1)
  .max(2048)
  .refine(src => {
    if (safeImageSrc(src) !== src || /[\\\s\p{Cc}\p{Cf}]/u.test(src)) return false
    if (/^(?:\.\/|\/)/.test(src)) return /^\.?\/[^/?#]/.test(src)
    return /^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(src) && absolute.safeParse(src).success
  }, '媒体地址须为无凭据的 http(s) 地址或以 /、./ 开头的站内路径')

const title = z.string().trim().min(1).max(160).optional()
const photo = z.strictObject({
  src: mediaSource,
  alt: z.string().trim().min(1).max(300),
  thumbnail: mediaSource.optional(),
  caption: z.string().trim().min(1).max(500).optional(),
})

const cue = z.strictObject({
  time: z.number().min(0).max(86400),
  text: z.string().trim().min(1).max(500),
})
const captions = z
  .array(cue)
  .min(1)
  .max(200)
  .superRefine((items, ctx) => {
    for (const [index, item] of items.entries()) {
      const previous = items[index - 1]
      if (previous && item.time <= previous.time) {
        ctx.addIssue({ code: 'custom', path: [index, 'time'], message: '字幕时间须按秒严格递增' })
        break
      }
    }
  })
const playback = { title, src: mediaSource, captions: captions.optional() }

export const mediaSchemas = {
  gallery: z.strictObject({ type: z.literal('gallery'), title, items: z.array(photo).min(1).max(24) }),
  audio: z.strictObject({
    type: z.literal('audio'),
    ...playback,
    waveform: z.array(z.number().min(0).max(1)).min(2).max(512).optional(),
  }),
  video: z.strictObject({ type: z.literal('video'), ...playback }),
} as const
