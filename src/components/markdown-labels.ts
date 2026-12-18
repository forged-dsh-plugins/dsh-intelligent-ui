/**
 * Markdown chrome labels.
 *
 * `MarkdownText` requires complete localized labels. The chat locale seat is
 * available as `t`, and unknown keys come back as the key itself, so every
 * lookup falls back to a bundled string.
 */
export interface MarkdownLabels {
  code: {
    copyLabel: string
    copiedLabel: string
    toolbarLabels: { codeLabel: string; wrapLabel: string; unwrapLabel: string }
  }
  footnotes: string
}

export type Translate = (key: string, params?: Record<string, unknown>) => string

export function label(
  t: Translate | undefined,
  key: string,
  fallback: string,
  params?: Record<string, unknown>,
): string {
  if (typeof t !== 'function') return fallback
  try {
    const value = t(key, params)
    return typeof value === 'string' && value !== key ? value : fallback
  } catch {
    return fallback
  }
}

export function markdownLabels(t: Translate | undefined): MarkdownLabels {
  return {
    code: {
      copyLabel: label(t, 'copy', 'Copy'),
      copiedLabel: label(t, 'copied', 'Copied'),
      toolbarLabels: {
        codeLabel: label(t, 'codeBlock.title', 'Code'),
        wrapLabel: label(t, 'codeBlock.wrap', 'Wrap'),
        unwrapLabel: label(t, 'codeBlock.unwrap', 'Unwrap'),
      },
    },
    footnotes: label(t, 'markdown.footnotes', 'Footnotes'),
  }
}
