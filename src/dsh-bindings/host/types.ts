/**
 * The slice of the Host plugin API this bundle uses. Typed locally: a plugin
 * bundle must not depend on Harness Host packages at runtime.
 */
import type { RouteHandler } from './http.js'
import type { ProjectionService, Stopping } from './post-check.js'

export interface WebServerRegisterOptions {
  kind: 'exact' | 'prefix'
  path: string
  handler: RouteHandler
}

export interface WebServerService {
  register(options: WebServerRegisterOptions): () => void
}

export interface PromptService {
  context(context: {
    name: string
    order: number
    text: () => string
    interpolate: boolean
    required: boolean
  }): () => void
}

export interface SkillService {
  register(skill: {
    name: string
    description: string
    source: string
    content: string
    resourceBase: { kind: 'directory'; path: string }
  }): () => void
}

/** Model-callable tool contract, mirrored from `@deepseek-ai/dsh-tools` locally. */
export interface ToolTextBlock {
  type: 'text'
  text: string
}

export interface ToolDefinition {
  name: string
  description: string
  /** Parameters as a standard JSON Schema object, not the tool DSL. */
  parameters: Record<string, unknown>
  output: {
    schema: Record<string, unknown>
    render: (args: unknown, value: unknown) => ToolTextBlock[]
  }
  execute(args: unknown, exec: { signal: AbortSignal }): Promise<unknown>
  isConcurrencySafe?: (args: unknown) => boolean
}

export interface ToolsService {
  /** Register a tool; returns a disposer when the host supports it. */
  register(definition: ToolDefinition): (() => void) | void
}

export interface HostContext {
  inject(names: readonly string[], callback: (context: HostContextWithServices) => void | Promise<void>): void
  effect(create: () => () => void, label?: string): void
}

export interface HostContextWithServices extends HostContext {
  on(name: 'agent/turn-stopping', listener: (payload: Stopping) => void): () => void
  readonly sessionProjections: ProjectionService
  readonly webServer: WebServerService
  readonly systemPrompt: PromptService
  readonly skills: SkillService
  readonly tools: ToolsService
}
