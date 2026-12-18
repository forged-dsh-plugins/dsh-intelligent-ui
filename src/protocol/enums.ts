export const STAT_TONE = ['up', 'down', 'neutral', 'warning'] as const
export const CHIP_TONE = ['neutral', 'info', 'success', 'warning', 'error'] as const
export const CALLOUT_TONE = ['info', 'success', 'warning', 'error'] as const
export const TIMELINE_TONE = ['done', 'error', 'warning', 'idle'] as const
export const STEP_STATE = ['done', 'current', 'next', 'todo', 'error'] as const
export const LIST_STATE = ['done', 'error', 'warning', 'info', 'todo', 'none'] as const
export const TREE_STATE = ['done', 'current', 'next', 'todo', 'error', 'info'] as const
export const COLUMN_ALIGN = ['left', 'center', 'right'] as const
export const GAP_SIZES = ['s', 'm', 'l'] as const
export const ROW_ALIGNS = ['start', 'center', 'end', 'stretch'] as const
export const TERMINAL_KINDS = ['cmd', 'out', 'err', 'note'] as const
export const DIFF_KINDS = ['add', 'del', 'ctx'] as const
export const CHART_KINDS = ['line', 'bar', 'pie', 'scatter', 'heatmap', 'histogram', 'box', 'radar'] as const
export const BUTTON_ACTIONS = ['send', 'copy'] as const
export const MARKDOWN_VARIANTS = ['normal', 'compact'] as const
export const FLOW_DIRECTIONS = ['LR', 'TB'] as const
export const EDGE_KINDS = ['solid', 'dashed'] as const

/** Return the matching literal without coercing arbitrary JSON values. */
export function enumOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find(item => item === value)
}
