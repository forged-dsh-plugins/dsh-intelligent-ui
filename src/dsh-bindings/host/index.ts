/**
 * dsh-genui Host half.
 *
 * Serves the lazily loaded Mermaid engine from the plugin's build output. The
 * browser half imports it on the first diagram instead of paying for it at
 * boot. Also owns global usage preferences and model-facing component guidance.
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUTHORIZE_ENDPOINT, BASE_PATH, SETTINGS_ENDPOINT } from '../../config/endpoints.js'
import { createAuthorizeHandler } from './actions.js'
import { createAssetHandler } from './routes/asset.js'
import { createSettingsHandler } from './routes/settings.js'
import { genuiCheckTool } from './genui-check-tool.js'
import { registerPostCheck } from './post-check.js'
import { usageGuidance } from './guidance.js'
import { SettingsStore } from '../settings/persistence.js'
import type { HostContext, HostContextWithServices } from './types.js'

export const name = 'dsh-genui'

const ASSET_DIRECTORY = fileURLToPath(new URL('../../assets/', import.meta.url))
const AGENTS_DIRECTORY = fileURLToPath(new URL('../../agents/', import.meta.url))
const LOG_DIRECTORY = join(homedir(), '.dsh', 'logs')

export function apply(ctx: HostContext): void {
  ctx.inject(['sessionProjections'], registerPostCheck)
  const settings = new SettingsStore(join(homedir(), '.dsh', 'genui-settings.json'))
  ctx.inject(['systemPrompt'], host => {
    // Runtime context refreshes at request admission, including providers that
    // cannot replace their leading system message mid-conversation. Never
    // interpolate: the component syntax itself uses literal {{key}} tokens.
    host.effect(
      () =>
        host.systemPrompt.context({
          name: 'dsh-genui:usage',
          order: 220,
          required: true,
          interpolate: false,
          text: () => {
            try {
              return usageGuidance(settings.get())
            } catch (error) {
              console.error('[dsh-genui] cannot read usage preference', error)
              return ''
            }
          },
        }),
      'dsh-genui: usage guidance',
    )
  })
  ctx.inject(['skills'], host => {
    // The skill body is an index; each topic lives in its own file under the
    // resource directory and is read on demand. A missing index is a build
    // fault: it disables the skill, but must not take the guidance down with it.
    host.effect(() => {
      let content: string
      try {
        content = readFileSync(join(AGENTS_DIRECTORY, 'README.md'), 'utf8')
      } catch (error) {
        console.error('[dsh-genui] agent guide index missing from the build output, skill not registered', error)
        return () => {}
      }
      return host.skills.register({
        name: 'genui',
        description:
          '在 DSH Web 回复中输出图表、表格、流程图与交互卡片时使用。索引按主题指向 genui、mermaid、drawio 的写法，按需读取对应文件。',
        source: 'runtime',
        resourceBase: { kind: 'directory', path: AGENTS_DIRECTORY },
        content,
      })
    }, 'dsh-genui: component skill')
  })
  ctx.inject(['tools'], host => {
    // The check tool is the writing-time half of the renderer's tolerant
    // parser: same rules, but reported as diagnostics instead of silence.
    host.effect(() => {
      const dispose = host.tools.register(genuiCheckTool)
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }, 'dsh-genui: check tool')
  })
  ctx.inject(['webServer'], (host: HostContextWithServices) => {
    host.effect(
      () =>
        host.webServer.register({ kind: 'exact', path: SETTINGS_ENDPOINT, handler: createSettingsHandler(settings) }),
      'dsh-genui: global settings',
    )
    host.effect(
      () => host.webServer.register({ kind: 'prefix', path: BASE_PATH, handler: createAssetHandler(ASSET_DIRECTORY) }),
      'dsh-genui: renderer assets',
    )
    host.effect(
      () =>
        host.webServer.register({
          kind: 'exact',
          path: AUTHORIZE_ENDPOINT,
          handler: createAuthorizeHandler(LOG_DIRECTORY),
        }),
      'dsh-genui: action authorize',
    )
  })
}
