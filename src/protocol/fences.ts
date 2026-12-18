/**
 * Top-level Markdown fence scanning.
 *
 * Mirrors the Markdown parser's own fence rules closely enough to split a
 * reply into prose segments and fenced code segments. Only top-level fences
 * are recognised: an opening line of three or more backticks (or tildes),
 * an info string, then the body up to a closing line using the same
 * character with at least the same length. An unclosed fence is reported as
 * open so callers can withhold the body until a closing marker arrives.
 */
export interface Fence {
  /** Offset of the opening fence line. */
  start: number
  /** Offset just past the closing fence line, or the end of the text when still open. */
  end: number
  /** Lower-cased info string, for example `mermaid`. */
  lang: string
  /** Fence body. */
  code: string
  /** Whether the closing fence has arrived. */
  closed: boolean
}

// Markdown uses physical lines, unlike JS multiline anchors which also match
// U+2028 and U+2029 inside otherwise valid JSON string literals.
const FENCE_LINE = /(?<![^\r\n]) {0,3}(`{3,}|~{3,})([^\r\n]*)(?:\r\n?|\n|$)/g

export function scanFences(text: string): Fence[] {
  const fences: Fence[] = []
  let open: { start: number; body: number; marker: string; lang: string } | null = null
  FENCE_LINE.lastIndex = 0
  for (let match = FENCE_LINE.exec(text); match !== null; match = FENCE_LINE.exec(text)) {
    if (open === null) {
      open = {
        start: match.index,
        body: FENCE_LINE.lastIndex,
        marker: match[1] ?? '',
        lang: (match[2] ?? '').trim().toLowerCase(),
      }
      continue
    }
    const marker = match[1] ?? ''
    const closing =
      marker[0] === open.marker[0] && marker.length >= open.marker.length && (match[2] ?? '').trim() === ''
    if (!closing) continue
    const end = FENCE_LINE.lastIndex
    fences.push({
      start: open.start,
      end,
      lang: open.lang,
      code: text.slice(open.body, match.index),
      closed: true,
    })
    open = null
  }
  if (open !== null) {
    fences.push({ start: open.start, end: text.length, lang: open.lang, code: text.slice(open.body), closed: false })
  }
  return fences
}

export type Segment = { kind: 'markdown'; text: string } | { kind: 'fence'; fence: Fence }

/** Lines that must keep their tight markdown form across single newlines. */
const STRUCTURAL_LINE = /^\s*(?:[-*+]\s|\d+[.)]\s|\||>|#{1,6}\s)/

/**
 * Harden soft breaks into paragraph breaks.
 *
 * Chat text often arrives with paragraphs joined by single newlines, which
 * markdown renders as one running line. Single breaks between plain lines
 * become blank lines, while tables, lists, quotes and headings keep their
 * tight form — a blank line there would split the structure. Fence bodies
 * never reach this function: callers harden the markdown segments only.
 */
export function hardenBreaks(text: string): string {
  const lines = text.split('\n')
  let out = ''
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    out += line
    if (index < lines.length - 1) {
      const next = lines[index + 1] ?? ''
      const keep = line === '' || next === '' || STRUCTURAL_LINE.test(line) || STRUCTURAL_LINE.test(next)
      out += keep ? '\n' : '\n\n'
    }
  }
  return out
}

/**
 * Split a text block around fences of one language.
 *
 * @param text - the assistant text block.
 * @param languages - info strings to lift out; everything else stays Markdown.
 * @returns ordered segments, with empty Markdown runs dropped.
 */
export function splitFences(text: string, languages: readonly string[]): Segment[] {
  // Most replies carry no fence at all: skip the scan instead of walking the
  // whole growing text on every streaming chunk.
  if (!text.includes('```') && !text.includes('~~~')) {
    return text.trim() === '' ? [] : [{ kind: 'markdown', text }]
  }
  const segments: Segment[] = []
  let cursor = 0
  for (const fence of scanFences(text)) {
    if (!languages.includes(fence.lang)) continue
    const before = text.slice(cursor, fence.start)
    if (before.trim() !== '') segments.push({ kind: 'markdown', text: before })
    segments.push({ kind: 'fence', fence })
    cursor = fence.end
  }
  const tail = text.slice(cursor)
  if (tail.trim() !== '') segments.push({ kind: 'markdown', text: tail })
  return segments.length === 0 && text.trim() !== '' ? [{ kind: 'markdown', text }] : segments
}
