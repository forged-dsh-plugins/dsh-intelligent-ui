import React, { useEffect, useRef, useState } from 'react'
import type { z } from 'zod'
import type { mediaSchemas } from '../../protocol/media.js'

type Media = z.infer<(typeof mediaSchemas)[keyof typeof mediaSchemas]>
type Gallery = Extract<Media, { type: 'gallery' }>
type Recording = Exclude<Media, Gallery>

function Photo({ src, alt }: { src: string; alt: string }): React.ReactElement {
  const [failed, setFailed] = useState(false)
  return failed ? (
    <span role="img" aria-label={alt}>
      图片无法加载
    </span>
  ) : (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      crossOrigin="anonymous"
      onError={() => setFailed(true)}
    />
  )
}

function GalleryView({ items }: Gallery): React.ReactElement {
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const photo = items[index]!
  const select = (next: number, focus = false): void => {
    const target = (next + items.length) % items.length
    setIndex(target)
    const thumb = strip.current?.children[target] as HTMLButtonElement | undefined
    if (focus) thumb?.focus({ preventScroll: true })
    if (thumb && strip.current)
      strip.current.scrollLeft = thumb.offsetLeft - (strip.current.clientWidth - thumb.offsetWidth) / 2
  }
  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const keys: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }
    if (!Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    event.stopPropagation()
    select(keys[event.key]!, strip.current?.contains(event.target as Node))
  }
  const nav = (
    <div className="dsh-genui-gallery-nav">
      {items.length > 1 && (
        <button type="button" className="dsh-genui-btn" onClick={() => select(index - 1)}>
          上一张
        </button>
      )}
      <span aria-live="polite" aria-atomic="true">
        {index + 1} / {items.length} · {photo.caption ?? photo.alt}
      </span>
      {items.length > 1 && (
        <button type="button" className="dsh-genui-btn" onClick={() => select(index + 1)}>
          下一张
        </button>
      )}
    </div>
  )
  return (
    <div className="dsh-genui-gallery" onKeyDown={onKeyDown}>
      <button
        type="button"
        className="dsh-genui-gallery-main"
        aria-label={`放大图片：${photo.alt}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Photo key={photo.src} src={photo.src} alt={photo.alt} />
        <span>放大</span>
      </button>
      {nav}
      {items.length > 1 && (
        <div ref={strip} role="group" aria-label="缩略图，方向键切换图片" className="dsh-genui-gallery-strip">
          {items.map((entry, i) => (
            <button
              type="button"
              key={i}
              aria-label={`第 ${i + 1} 张：${entry.alt}`}
              aria-pressed={index === i}
              tabIndex={index === i ? 0 : -1}
              onClick={() => select(i)}
            >
              <Photo src={entry.thumbnail ?? entry.src} alt={entry.alt} />
            </button>
          ))}
        </div>
      )}
      <dialog ref={dialog} className="dsh-genui-gallery-dialog" aria-label="放大查看图片">
        <button type="button" className="dsh-genui-action" onClick={() => dialog.current?.close()}>
          关闭
        </button>
        <Photo key={photo.src} src={photo.src} alt={photo.alt} />
        {nav}
      </dialog>
    </div>
  )
}

function clock(seconds: number): string {
  const whole = Math.floor(seconds)
  const pair = (n: number): string => String(n).padStart(2, '0')
  const hours = whole >= 3600 ? `${Math.floor(whole / 3600)}:` : ''
  return `${hours}${pair(Math.floor(whole / 60) % 60)}:${pair(whole % 60)}`
}

function Waveform({ samples, progress }: { samples: number[]; progress: number }): React.ReactElement {
  // Each sample describes an equal time interval. Silence has zero height.
  return (
    <svg
      className="dsh-genui-media-wave"
      role="img"
      aria-label="音频波形"
      viewBox={`0 -1 ${samples.length} 2`}
      preserveAspectRatio="none"
    >
      {samples.map((peak, i) => (
        <rect
          key={i}
          x={i + 0.1}
          y={-peak}
          width={0.8}
          height={2 * peak}
          fill="currentColor"
          opacity={i < progress * samples.length ? 1 : 0.4}
        />
      ))}
    </svg>
  )
}

function Player({ item, loaded }: { item: Recording; loaded: boolean }): React.ReactElement {
  const player = useRef<HTMLMediaElement | null>(null)
  useEffect(() => {
    const element = player.current
    if (!element || !loaded) return
    const observer = new MutationObserver(() => {
      if (element.closest('[hidden]')) element.pause()
    })
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      observer.observe(parent, { attributeFilter: ['hidden'] })
      if (parent.classList.contains('dsh-genui-card')) break
    }
    return () => observer.disconnect()
  }, [loaded])
  const pendingTime = useRef<number | null>(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')
  const Tag = item.type
  const captions = item.captions ?? []
  const current = captions.reduce((active, cue, i) => (cue.time <= time ? i : active), -1)
  const seek = (seconds: number): void => {
    const media = player.current
    if (!media) return
    if (!media.readyState) {
      // A cue may be the first interaction, before the browser has read metadata.
      pendingTime.current = seconds
      media.preload = 'metadata'
      media.load()
      return
    }
    try {
      if (seconds > media.duration) return setError('字幕时间超出媒体时长。')
      media.currentTime = seconds
      setTime(media.currentTime)
      setError('')
    } catch {
      setError('当前媒体不支持跳转。')
    }
  }
  return (
    <>
      {item.type === 'audio' && item.waveform && (
        <Waveform samples={item.waveform} progress={duration > 0 ? time / duration : 0} />
      )}
      {loaded && (
        <Tag
          ref={node => {
            player.current = node
          }}
          controls
          playsInline
          preload="none"
          crossOrigin="anonymous"
          src={item.src}
          aria-label={item.title ?? (Tag === 'audio' ? '音频' : '视频')}
          onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
          onDurationChange={event => setDuration(event.currentTarget.duration)}
          onLoadedMetadata={() => {
            if (pendingTime.current !== null) seek(pendingTime.current)
            pendingTime.current = null
          }}
          onError={() => setError('无法加载媒体，请检查地址、格式或跨域访问权限。')}
        />
      )}
      {error && <div role="status">{error}</div>}
      {captions.length > 0 && (
        <>
          {loaded && <div className="dsh-genui-media-current">{captions[current]?.text}</div>}
          <div className="dsh-genui-media-captions" role="group" aria-label="按时间跳转字幕">
            {captions.map((cue, i) => (
              <button
                key={cue.time}
                type="button"
                className="dsh-genui-btn"
                disabled={!loaded || (duration > 0 && cue.time > duration)}
                aria-current={loaded && current === i ? 'time' : undefined}
                onClick={() => seek(cue.time)}
              >
                <span>{clock(cue.time)}</span>
                {cue.text}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function MediaContent({ item, sources }: { item: Media; sources: string[] }): React.ReactElement {
  const [loaded, setLoaded] = useState(false)
  const origins = new Set(
    sources.map(src => (src.startsWith('/') || src.startsWith('./') ? '本站' : new URL(src).origin)),
  )
  const kind = item.type === 'gallery' ? `图片（${item.items.length} 张）` : item.type === 'audio' ? '音频' : '视频'
  return (
    <section className="dsh-genui-media" aria-label={item.title ?? kind}>
      {item.title && <div className="dsh-genui-block-title">{item.title}</div>}
      {!loaded && (
        <div className="dsh-genui-media-consent">
          <span>媒体来源：{Array.from(origins).join('、')}</span>
          <button type="button" className="dsh-genui-action" onClick={() => setLoaded(true)}>
            加载{kind}
          </button>
        </div>
      )}
      {item.type === 'gallery' ? loaded && <GalleryView {...item} /> : <Player item={item} loaded={loaded} />}
    </section>
  )
}

export function MediaExplorer({ item }: { item: Media }): React.ReactElement {
  // Consent is local to the exact set of URLs, including thumbnails. Replacing a
  // card in the same React slot must not silently load a new origin or file.
  const sources =
    item.type === 'gallery' ? item.items.flatMap(entry => [entry.src, entry.thumbnail ?? entry.src]) : [item.src]
  return <MediaContent key={JSON.stringify([item.type, ...sources])} item={item} sources={sources} />
}
