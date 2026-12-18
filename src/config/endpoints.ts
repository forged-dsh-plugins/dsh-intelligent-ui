/** Wire paths and limits shared by the Web client and the local DSH host. */
export const BASE_PATH = '/dsh-genui'
export const SETTINGS_ENDPOINT = `${BASE_PATH}/settings`
export const AUTHORIZE_ENDPOINT = `${BASE_PATH}/action/authorize`
export const MAX_SEND_CHARS = 4_000

// Only public renderer assets belong here. The skill guide stays host-only.
export const RENDERER_FILES = {
  mermaid: 'mermaid.mjs',
  katex: 'katex.mjs',
  drawio: 'drawio/viewer.min.js',
} as const

export function rendererUrl(name: keyof typeof RENDERER_FILES): string {
  return `${BASE_PATH}/${RENDERER_FILES[name]}`
}
