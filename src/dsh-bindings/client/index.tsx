/**
 * dsh-genui client half.
 *
 * Registers the assistant-step renderer at priority −20 so it replaces the
 * shipped view. The shipped registration already declares the reasoning and
 * image child slots, so this entry must not declare them again (the registry
 * rejects duplicate declarations) and therefore must not depend on the
 * inherited `renderSlot`; the factory path is used instead.
 */
import type React from 'react'
import { RegisteredAssistantView } from './AssistantStepView'
import { FileToolView } from './FileToolView'
import { UiModeButton } from '../settings/UiModeButton'
import type { ClientContext } from './types'
import { setRuntime } from './runtime'
import { ensureStyles } from '../../styles'

export const inject = ['slots', 'sessions']

const VERSION = 'dsh-genui/0.1.0'
const PRIORITY = -20

export function apply(ctx: ClientContext): void {
  ensureStyles()
  setRuntime({ sessions: ctx.sessions })
  try {
    console.info(`[${VERSION}] assistant-step renderer armed (priority ${PRIORITY})`)
  } catch {
    /* no console during SSR */
  }
  // Keyed tool views replace the shipped rows for these wire names. The
  // built-in toolkit ("tk") claims the same keys at priority 0, and a refused
  // duplicate throws during reconcile (outside any try/catch here), which
  // aborts the whole client registration chain — so these must carry a lower
  // priority to shadow it instead of colliding.
  for (const key of ['write', 'edit'] as const) {
    try {
      ctx.slots.inject('tool.call.toolview', () =>
        ctx.slots.register(
          { name: 'tool.call.toolview', key, priority: PRIORITY - 1 },
          FileToolView as unknown as (props: never) => React.ReactNode,
        ),
      )
    } catch (cause) {
      console.error(`[${VERSION}] tool view registration refused for ${key}`, cause)
    }
  }

  // Usage-preference pill. `conversation.input.right` is the compact-control
  // seat just before the submit action, so the pill lands at the bottom right of
  // the composer and its panel opens upward from there.
  try {
    ctx.slots.inject('conversation.input.right', () =>
      ctx.slots.register(
        { name: 'conversation.input.right', id: 'dsh-genui-mode', order: 10 },
        UiModeButton as unknown as (props: never) => React.ReactNode,
      ),
    )
  } catch (cause) {
    console.error(`[${VERSION}] usage button registration refused`, cause)
  }

  ctx.slots.inject('conversation.chat.node', () =>
    ctx.slots.register(
      {
        name: 'conversation.chat.node',
        key: 'assistant-step',
        locale: 'chat',
        priority: PRIORITY,
      },
      RegisteredAssistantView as unknown as (props: never) => React.ReactNode,
    ),
  )
}
