/**
 * Entry of the lazily loaded KaTeX asset. Built as one standalone ES module
 * that the page imports from `/dsh-genui/katex.mjs` on the first formula.
 * The stylesheet ships inside the module with its fonts inlined as data
 * URLs, so the whole bundle is a single file and works offline.
 */
import katex from 'katex'
import css from 'katex/dist/katex.min.css?inline'

export const stylesheet = css
export default katex
