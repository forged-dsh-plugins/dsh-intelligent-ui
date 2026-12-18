/** Shared across sessions and processes, committed atomically before acknowledging. */
import { readFileSync } from 'node:fs'
import { mkdir, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DEFAULT_USAGE_MODE, isUsageSettings, type UsageMode } from '../../config/settings.js'

export class SettingsStore {
  private pending: Promise<void> = Promise.resolve()

  constructor(readonly path: string) {}

  /** Read on assembly too, so another browser/server's saved choice is visible. */
  get(): UsageMode {
    let raw: string
    try {
      raw = readFileSync(this.path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return DEFAULT_USAGE_MODE
      throw error
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isUsageSettings(parsed)) throw new Error('Invalid genui settings')
    return parsed.mode
  }

  set(mode: UsageMode): Promise<void> {
    const operation = this.pending.then(async () => {
      const directory = dirname(this.path)
      await mkdir(directory, { recursive: true })
      const temporary = join(directory, `.genui-settings-${randomUUID()}.tmp`)
      try {
        await writeFile(temporary, `${JSON.stringify({ mode })}\n`, { mode: 0o600, flag: 'wx' })
        await rename(temporary, this.path)
      } finally {
        await unlink(temporary).catch(error => {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        })
      }
    })
    this.pending = operation.catch(() => {})
    return operation
  }
}
