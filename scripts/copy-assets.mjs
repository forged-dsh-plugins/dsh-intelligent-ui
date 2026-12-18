/**
 * Copies the vendored draw.io viewer and the model-facing guides into the
 * build output. Both stay out of the vite builds: one is a static vendored
 * file, the other is documentation, and neither is a bundler input.
 */
import { cp, mkdir } from 'node:fs/promises'

const from = new URL('../src/third_party/drawio/', import.meta.url)
const to = new URL('../dist/assets/drawio/', import.meta.url)
await mkdir(to, { recursive: true })
await cp(from, to, { recursive: true })
await cp(new URL('../document/agents/', import.meta.url), new URL('../dist/agents/', import.meta.url), { recursive: true })
