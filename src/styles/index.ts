/**
 * Styles are injected once as plain CSS with a plugin-owned prefix. Class names
 * carry `dsh-genui-` so nothing here can collide with the shell's CSS modules.
 */
import stylesheet from './index.css?inline'

const STYLE_ATTRIBUTE = 'data-dsh-genui'
export const CSS = stylesheet

/** Install the stylesheet once per page. */
export function ensureStyles(): void {
  if (typeof document === 'undefined') return
  const previous = document.querySelector(`style[${STYLE_ATTRIBUTE}]`)
  if (previous) {
    if (previous.textContent !== CSS) previous.textContent = CSS
    return
  }
  const style = document.createElement('style')
  style.setAttribute(STYLE_ATTRIBUTE, '')
  style.textContent = CSS
  document.head.appendChild(style)
}
