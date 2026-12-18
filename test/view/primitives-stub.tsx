/**
 * Test double for the host UI primitives.
 *
 * The real module lives in the page's runtime module table and is not
 * resolvable from node, so the view build aliases this stub in its place.
 * The stub keeps just enough shape for assertions: the markdown text in a
 * marked wrapper, JSON as a labelled pre.
 */
import React from 'react'

// Exercise the built-in listing when the host has no optional code renderer.
export const CodeBlock = undefined

export function MarkdownText({ text }: { text: string }): React.ReactElement {
  return <div className="stub-markdown">{text}</div>
}

export function JsonBlock({ label, payload }: { label: string; payload: unknown }): React.ReactElement {
  return (
    <pre className="stub-json">
      {label}
      {JSON.stringify(payload)}
    </pre>
  )
}
