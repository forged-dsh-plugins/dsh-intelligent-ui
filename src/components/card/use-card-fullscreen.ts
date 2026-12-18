import { useEffect, useRef, useState } from 'react'

/** Keep the original DOM subtree mounted: portalling a second copy would reset
 * controls, iframe previews, the current tab and the user's text selection. */
export function useCardFullscreen() {
  const card = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const element = card.current
    if (!element || !expanded) return
    const doc = element.ownerDocument
    const button = trigger.current
    const onFullscreenChange = () => {
      if (doc.fullscreenElement !== element) setExpanded(false)
    }
    const onKey = (event: KeyboardEvent) => {
      // Let the gallery's native modal own Escape and Tab while it is open.
      if (element.querySelector('dialog[open]')) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setExpanded(false)
      } else if (event.key === 'Tab') {
        const candidates = element.querySelectorAll<HTMLElement>(
          'button, input, textarea, select, a[href], iframe, [tabindex]',
        )
        const focusable = [...candidates].filter(
          node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length,
        )
        const first = focusable[0]
        const last = focusable.at(-1)
        if (!element.contains(doc.activeElement) || doc.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault()
          const next = event.shiftKey ? last : first
          next?.focus()
        }
      }
    }
    button?.focus({ preventScroll: true })
    doc.addEventListener('fullscreenchange', onFullscreenChange)
    doc.addEventListener('keydown', onKey, true)
    return () => {
      doc.removeEventListener('fullscreenchange', onFullscreenChange)
      doc.removeEventListener('keydown', onKey, true)
      if (doc.fullscreenElement === element) void doc.exitFullscreen().catch(() => {})
      element.removeAttribute('popover')
      element.parentElement?.style.removeProperty('height')
      button?.focus({ preventScroll: true })
    }
  }, [expanded])

  function toggle() {
    const element = card.current
    if (!element) return
    if (expanded) return setExpanded(false)
    // Preserve the chat row's height while the card is outside normal flow.
    if (element.parentElement) element.parentElement.style.height = `${element.getBoundingClientRect().height}px`
    setExpanded(true)
    const fallback = () => {
      if (!element.isConnected || !element.parentElement?.style.height || !element.showPopover) return
      // In embedded browsers a transformed chat ancestor may clip fixed content.
      // The popover top layer avoids that where available, otherwise CSS suffices.
      try {
        element.popover = 'manual'
        element.showPopover()
      } catch {
        element.removeAttribute('popover')
      }
    }
    try {
      if (element.requestFullscreen && element.ownerDocument.fullscreenEnabled) {
        void element.requestFullscreen().catch(fallback)
      } else fallback()
    } catch {
      fallback()
    }
  }

  return { card, trigger, expanded, toggle }
}
