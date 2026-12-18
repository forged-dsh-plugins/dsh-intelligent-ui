/**
 * draw.io viewer loader.
 *
 * The viewer is a plain UMD script that installs `window.GraphViewer`. It is
 * served from the plugin's own route on first use, the same way the Mermaid
 * engine is, so the boot bundle stays small.
 */
import { rendererUrl } from '../../config/endpoints'

export interface DrawioViewer {
  /**
   * Renders the element carrying `data-mxgraph`. The second argument is a
   * completion callback, not a config object: the viewer reads its config
   * from the attribute.
   */
  createViewerForElement(element: HTMLElement, done?: (viewer: unknown) => void): unknown
}

declare global {
  interface Window {
    GraphViewer?: DrawioViewer
  }
}

const VIEWER_URL = rendererUrl('drawio')

let pending: Promise<DrawioViewer> | null = null

export function loadDrawio(): Promise<DrawioViewer> {
  if (pending !== null) return pending
  pending = new Promise<DrawioViewer>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = VIEWER_URL
    script.async = true
    script.onload = () => {
      if (window.GraphViewer === undefined) {
        reject(new Error('GraphViewer 没有挂到 window 上'))
        return
      }
      resolve(window.GraphViewer)
    }
    script.onerror = () => reject(new Error('drawio 查看器没加载下来'))
    document.head.appendChild(script)
  }).catch((cause: unknown) => {
    pending = null
    throw cause
  })
  return pending
}
