/**
 * Line diff for edit previews.
 *
 * Plain LCS over lines, bounded so a huge file cannot stall the page: past
 * the cap the card falls back to "whole block replaced", which is still
 * honest about what changed.
 */
export type DiffLineKind = 'context' | 'add' | 'remove'

export interface DiffLine {
  kind: DiffLineKind
  text: string
}

const MAX_LINES = 400

function splitLines(text: string): string[] {
  const lines = text.split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

/** Compute a line diff between the two texts. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = splitLines(before)
  const b = splitLines(after)
  if (a.length > MAX_LINES || b.length > MAX_LINES) {
    return [...a.map(text => ({ kind: 'remove' as const, text })), ...b.map(text => ({ kind: 'add' as const, text }))]
  }
  const n = a.length
  const m = b.length
  const width = m + 1
  const table = new Uint32Array((n + 1) * width)
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        a[i] === b[j]
          ? (table[(i + 1) * width + (j + 1)] ?? 0) + 1
          : Math.max(table[(i + 1) * width + j] ?? 0, table[i * width + (j + 1)] ?? 0)
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: 'context', text: a[i] ?? '' })
      i += 1
      j += 1
    } else if ((table[(i + 1) * width + j] ?? 0) >= (table[i * width + (j + 1)] ?? 0)) {
      out.push({ kind: 'remove', text: a[i] ?? '' })
      i += 1
    } else {
      out.push({ kind: 'add', text: b[j] ?? '' })
      j += 1
    }
  }
  while (i < n) {
    out.push({ kind: 'remove', text: a[i] ?? '' })
    i += 1
  }
  while (j < m) {
    out.push({ kind: 'add', text: b[j] ?? '' })
    j += 1
  }
  return out
}

/** Count added and removed lines. */
export function diffStats(lines: readonly DiffLine[]): { added: number; removed: number } {
  let added = 0
  let removed = 0
  for (const line of lines) {
    if (line.kind === 'add') added += 1
    else if (line.kind === 'remove') removed += 1
  }
  return { added, removed }
}

/** Collapse runs of unchanged lines longer than the context window. */
export function compactDiff(
  lines: readonly DiffLine[],
  context = 3,
): Array<DiffLine | { kind: 'gap'; hidden: number }> {
  const keep = new Set<number>()
  lines.forEach((line, index) => {
    if (line.kind === 'context') return
    for (let offset = -context; offset <= context; offset += 1) {
      const target = index + offset
      if (target >= 0 && target < lines.length) keep.add(target)
    }
  })
  const out: Array<DiffLine | { kind: 'gap'; hidden: number }> = []
  let hidden = 0
  lines.forEach((line, index) => {
    if (keep.has(index)) {
      if (hidden > 0) {
        out.push({ kind: 'gap', hidden })
        hidden = 0
      }
      out.push(line)
    } else {
      hidden += 1
    }
  })
  if (hidden > 0) out.push({ kind: 'gap', hidden })
  return out
}
