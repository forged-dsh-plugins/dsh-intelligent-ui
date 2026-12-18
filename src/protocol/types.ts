import type * as enums from './enums.js'
import type { SchemaLeaf } from './definitions.js'

export type StatTone = (typeof enums.STAT_TONE)[number]
export type CalloutTone = (typeof enums.CALLOUT_TONE)[number]
export type TimelineTone = (typeof enums.TIMELINE_TONE)[number]
export type StateValue = string | number | boolean

export type ChartKind = (typeof enums.CHART_KINDS)[number]

export type ChipTone = (typeof enums.CHIP_TONE)[number]

/** `next` marks the phase that comes after the one in progress. */
export type StepState = (typeof enums.STEP_STATE)[number]

export type ListState = (typeof enums.LIST_STATE)[number]

export type TreeState = (typeof enums.TREE_STATE)[number]

export type ColumnAlign = (typeof enums.COLUMN_ALIGN)[number]

export type GapSize = (typeof enums.GAP_SIZES)[number]

export type RowAlign = (typeof enums.ROW_ALIGNS)[number]

/**
 * A table cell is plain text, or text plus formatting. `tone` renders as a
 * status chip, `code` as inline monospace, `href` as a safe link. Formatting
 * never takes part in sorting or filtering: those read `text` only.
 */
export type TableCell = string | { text: string; tone?: ChipTone; code?: boolean; href?: string; align?: ColumnAlign }

/** A column is a bare label, or a label plus per-column presentation. */
export type TableColumn = string | { label: string; align?: ColumnAlign; width?: string; mono?: boolean }

/** One source line annotation, printed under the block as `L2 · note`. */
export type CodeAnnotation = { line: number; text: string }

export type TreeNode = {
  label: string
  note?: string
  state?: TreeState
  badge?: string
  href?: string
  children?: TreeNode[]
  open?: boolean
}

export type TerminalLineKind = (typeof enums.TERMINAL_KINDS)[number]

export type DiffLineKind = (typeof enums.DIFF_KINDS)[number]

export type RangeTone = (typeof enums.CHIP_TONE)[number]

export type FlowDirection = (typeof enums.FLOW_DIRECTIONS)[number]

/** One node of a layered flow; ids must be unique across the whole flow. */
export type FlowNode = {
  id: string
  label: string
  note?: string
  state?: TreeState
  badge?: string
}

export type FlowEdge = {
  from: string
  to: string
  label?: string
  kind?: (typeof enums.EDGE_KINDS)[number]
}

/**
 * One phase of a plan: a step that can carry a time estimate, a deliverable
 * and its own task checklist.
 */
export type PlanItem = {
  label: string
  state: StepState
  time?: string
  output?: string
  note?: string
  /** Who carries this phase, shown as a small chip next to the label. */
  owner?: string
  tasks?: Array<{ text: string; state: ListState }>
}

export type GenUiComponent =
  | SchemaLeaf
  | {
      type: 'plan'
      title?: string
      /** One sentence describing what the plan achieves. */
      goal?: string
      /** When the whole plan should land, e.g. "10 月 20 日". */
      deadline?: string
      items: PlanItem[]
    }
  | {
      type: 'stat'
      label: string
      value: string
      delta?: string
      tone?: StatTone
      note?: string
      /** Optional trend line drawn inside the tile; two values at minimum. */
      spark?: number[]
    }
  | { type: 'steps'; title?: string; items: Array<{ label: string; state: StepState; note?: string }> }
  | { type: 'divider'; label?: string }
  | { type: 'list'; title?: string; items: Array<{ text: string; state: ListState; note?: string }> }
  | { type: 'progress'; label: string; value: number; max: number; tone?: ChipTone; note?: string }
  | { type: 'tags'; title?: string; items: Array<{ label: string; tone: ChipTone }> }
  | { type: 'kv'; title?: string; items: Array<{ key: string; value: string }> }
  | {
      type: 'table'
      title?: string
      caption?: string
      columns: TableColumn[]
      rows: TableCell[][]
      sortable: boolean
      search: boolean
    }
  | { type: 'timeline'; items: Array<{ title: string; time?: string; description?: string; tone?: TimelineTone }> }
  | { type: 'callout'; tone?: CalloutTone; title?: string; text: string }
  | {
      /** Prose inside the card. Rendered through the host markdown pipeline. */
      type: 'markdown'
      text: string
      variant?: (typeof enums.MARKDOWN_VARIANTS)[number]
    }
  | {
      /** Numbered source block with optional highlight lines and annotations. */
      type: 'code'
      language?: string
      filename?: string
      lines: string[]
      /** Present when the source was clipped to MAX_CODE_LINES. */
      truncatedFrom?: number
      lineNumbers: boolean
      highlight: number[]
      annotations: CodeAnnotation[]
      wrap: boolean
      copy: boolean
    }
  | {
      /** Indented, collapsible hierarchy: device trees, file trees, deps. */
      type: 'tree'
      title?: string
      nodes: TreeNode[]
      /** Present when the node count was clipped to MAX_TREE_NODES. */
      truncatedFrom?: number
      defaultOpenDepth: number
      mono: boolean
      compact: boolean
    }
  | { type: 'select'; label: string; stateKey: string; options: Array<{ value: string; label: string }> }
  | { type: 'slider'; label: string; stateKey: string; min: number; max: number; step: number }
  | { type: 'checkbox'; label: string; stateKey: string; defaultChecked: boolean }
  | { type: 'input'; label: string; stateKey: string; placeholder?: string }
  | { type: 'radio'; label: string; stateKey: string; options: Array<{ value: string; label: string }> }
  | { type: 'button'; label: string; action: (typeof enums.BUTTON_ACTIONS)[number]; text: string }
  | {
      type: 'chart'
      kind: ChartKind
      title?: string
      labels: string[]
      series: Array<{ name: string; values: number[]; formula?: string }>
      unit?: string
      /** Pie only: punch the middle out and print the total there. */
      donut: boolean
      /** Bar and line: print the numbers on the plot, not just on hover. */
      values: boolean
    }
  | { type: 'row'; gap?: GapSize; align?: RowAlign; wrap: boolean; components: GenUiComponent[] }
  | { type: 'grid'; columns: number; gap?: GapSize; components: GenUiComponent[] }
  | { type: 'section'; title: string; description?: string; components: GenUiComponent[] }
  | {
      /** Tabbed container: one panel visible at a time, local state only. */
      type: 'tabs'
      items: Array<{ label: string; components: GenUiComponent[] }>
      defaultTab: number
    }
  | {
      /** Stacked collapsible panels, local state only. */
      type: 'accordion'
      multiple: boolean
      items: Array<{ label: string; open: boolean; components: GenUiComponent[] }>
    }
  | {
      /** Terminal transcript: command, output, error and note lines. */
      type: 'terminal'
      title?: string
      prompt: string
      copy: boolean
      lines: Array<{ kind: TerminalLineKind; text: string }>
      /** Present when the transcript was clipped to MAX_TERMINAL_LINES. */
      truncatedFrom?: number
    }
  | {
      /** A diagram source (Mermaid) rendered inside the card. */
      type: 'diagram'
      format: 'mermaid'
      title?: string
      source: string
    }
  | {
      /** Unified-diff hunks supplied by the model, not computed here. */
      type: 'diff'
      filename?: string
      language?: string
      copy: boolean
      hunks: Array<{ header?: string; lines: Array<{ kind: DiffLineKind; text: string }> }>
      /** Present when the diff was clipped to MAX_DIFF_LINES. */
      truncatedFrom?: number
    }
  | {
      /** Proportional segment bar: byte layouts, memory maps. */
      type: 'range-map'
      title?: string
      total: number
      unit: string
      segments: Array<{ offset: number; length: number; label: string; tone?: RangeTone; note?: string }>
      /** Present when segments overlap; the card then shows data, not the bar. */
      overlapError?: string
      /** Present when the segment count was clipped to MAX_RANGE_SEGMENTS. */
      truncatedFrom?: number
    }
  | {
      /** Layered DAG with per-node state; layout is ours, no coordinates. */
      type: 'flow'
      title?: string
      direction: FlowDirection
      layers: FlowNode[][]
      edges: FlowEdge[]
      /** Present when ids repeat, edges dangle or a layer is empty. */
      structureError?: string
    }
  | {
      /** Inline image with a safe source and lazy loading. */
      type: 'image'
      src: string
      alt: string
      caption?: string
      width?: string
    }
  | { type: 'quote'; text: string; source?: string; href?: string }
  | {
      /** LaTeX rendered by KaTeX on first use; falls back to plain text. */
      type: 'math'
      tex: string
      display: boolean
    }
  | {
      /** Sandboxed HTML/CSS preview. Scripts, when allowed, run in an
       * opaque-origin iframe with no access to the page or the session. */
      type: 'preview'
      title?: string
      source: string
      /** Present when the height was clamped to the supported range. */
      clampedHeight?: { from: number; to: number }
      height: number
      interactive: boolean
    }

export interface GenUiBlock {
  components: GenUiComponent[]
  computed?: Record<string, string>
  /** Initial values of the interactive state. */
  state: Record<string, StateValue>
  /** Component types that were present but not recognised. */
  unknown: string[]
  /** Human-readable notes about clipping, kept small and shown at the end. */
  limits: string[]
}

export type ParseResult = { ok: true; block: GenUiBlock } | { ok: false; error: string }
