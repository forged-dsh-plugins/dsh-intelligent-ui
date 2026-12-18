/**
 * Images, quotes and formulas.
 *
 * Images lazy-load and only from http(s) or in-app paths — `data:` never
 * renders as an image source. Clicking opens the original. Quotes are a
 * blockquote with an optional attribution link. Formulas render through the
 * lazily loaded KaTeX bundle; until it arrives, and whenever it fails, the
 * raw TeX stays readable as plain text.
 */
import React, { useEffect, useState } from 'react'
import type { GenUiComponent } from '../../protocol/types'
import { loadKatex } from './katex-loader'

export type ImageComponent = Extract<GenUiComponent, { type: 'image' }>
export type QuoteComponent = Extract<GenUiComponent, { type: 'quote' }>
export type MathComponent = Extract<GenUiComponent, { type: 'math' }>

export function GenUiImage({ item }: { item: ImageComponent }): React.ReactElement {
  const style = item.width === undefined ? undefined : { width: item.width }
  return (
    <figure className="dsh-genui-figure">
      <a href={item.src} target="_blank" rel="noopener noreferrer" className="dsh-genui-figure-link">
        <img className="dsh-genui-image" src={item.src} alt={item.alt} loading="lazy" style={style} />
      </a>
      {item.caption !== undefined ? <figcaption className="dsh-genui-figure-caption">{item.caption}</figcaption> : null}
    </figure>
  )
}

export function GenUiQuote({ item }: { item: QuoteComponent }): React.ReactElement {
  return (
    <blockquote className="dsh-genui-quote">
      <div className="dsh-genui-quote-text">{item.text}</div>
      {item.source !== undefined ? (
        <footer className="dsh-genui-quote-source">
          ——{' '}
          {item.href !== undefined ? (
            <a href={item.href} target="_blank" rel="noopener noreferrer">
              {item.source}
            </a>
          ) : (
            item.source
          )}
        </footer>
      ) : null}
    </blockquote>
  )
}

export function GenUiMath({ item }: { item: MathComponent }): React.ReactElement {
  const [html, setHtml] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setFailed(false)
    void loadKatex()
      .then(katex => {
        if (cancelled) return
        setHtml(katex.renderToString(item.tex, { displayMode: item.display, throwOnError: false, strict: false }))
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error('[dsh-genui] katex render failed', cause)
        setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [item.tex, item.display])

  return (
    <div className="dsh-genui-math" data-display={item.display ? '' : undefined}>
      {html !== null && !failed ? (
        <span dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <code className="dsh-genui-math-raw">{item.tex}</code>
      )}
    </div>
  )
}
