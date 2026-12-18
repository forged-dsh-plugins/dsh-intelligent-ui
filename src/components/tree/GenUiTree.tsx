/**
 * Indented, collapsible hierarchy: device trees, file trees, dependency
 * trees. Rows focus and fold from the keyboard (Enter / Space, arrows), and
 * each node can carry a state dot, a badge, a muted note and a safe link.
 */
import React, { useCallback, useState } from 'react'
import type { GenUiComponent, TreeNode } from '../../protocol/types'

export type TreeComponent = Extract<GenUiComponent, { type: 'tree' }>

/** Move focus between visible rows inside this tree only. */
function focusSiblingRow(current: HTMLElement, direction: 1 | -1): void {
  const root = current.closest('[role="tree"]')
  if (root === null) return
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-tree-row]'))
  const index = rows.indexOf(current)
  const next = rows[index + direction]
  if (next !== undefined) next.focus()
}

interface NodeProps {
  node: TreeNode
  depth: number
  path: string
  mono: boolean
  compact: boolean
  /** Manual folds win over `open`, which wins over the default depth. */
  isOpen: (node: TreeNode, path: string, depth: number) => boolean
  onToggle: (path: string) => void
}

function TreeRow({ node, depth, path, mono, compact, isOpen, onToggle }: NodeProps): React.ReactElement {
  const children = node.children ?? []
  const expanded = isOpen(node, path, depth)
  const foldable = children.length > 0
  return (
    <div
      className="dsh-genui-tree-item"
      role="treeitem"
      aria-level={depth + 1}
      aria-expanded={foldable ? expanded : undefined}
    >
      <div
        className="dsh-genui-tree-row"
        data-tree-row=""
        data-state={node.state ?? undefined}
        tabIndex={0}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            focusSiblingRow(event.currentTarget, event.key === 'ArrowDown' ? 1 : -1)
            return
          }
          if ((event.key === 'Enter' || event.key === ' ') && foldable && event.target === event.currentTarget) {
            event.preventDefault()
            onToggle(path)
          }
        }}
      >
        {foldable ? (
          <button
            type="button"
            className="dsh-genui-tree-toggle"
            aria-label={expanded ? '折叠' : '展开'}
            aria-expanded={expanded}
            tabIndex={-1}
            onClick={() => onToggle(path)}
          >
            <span className="dsh-genui-tree-chevron" aria-hidden>
              {expanded ? '▾' : '▸'}
            </span>
          </button>
        ) : (
          <span className="dsh-genui-tree-toggle dsh-genui-tree-leafmark" aria-hidden />
        )}
        {node.state !== undefined ? <span className="dsh-genui-tree-dot" data-state={node.state} aria-hidden /> : null}
        {node.href !== undefined ? (
          <a className="dsh-genui-tree-label" href={node.href}>
            {node.label}
          </a>
        ) : (
          <span className="dsh-genui-tree-label" data-mono={mono ? '' : undefined}>
            {node.label}
          </span>
        )}
        {node.badge !== undefined ? <span className="dsh-genui-tree-badge">{node.badge}</span> : null}
        {node.note !== undefined ? <span className="dsh-genui-tree-note">{node.note}</span> : null}
      </div>
      {foldable && expanded ? (
        <div className="dsh-genui-tree-group" role="group">
          {children.map((child, index) => (
            <TreeRow
              key={index}
              node={child}
              depth={depth + 1}
              path={`${path}:${index}`}
              mono={mono}
              compact={compact}
              isOpen={isOpen}
              onToggle={onToggle}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function GenUiTree({ item }: { item: TreeComponent }): React.ReactElement {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})

  const isOpen = useCallback(
    (node: TreeNode, path: string, depth: number): boolean => {
      const manual = overrides[path]
      if (manual !== undefined) return manual
      if (node.open !== undefined) return node.open
      return depth < item.defaultOpenDepth
    },
    [overrides, item.defaultOpenDepth],
  )

  const onToggle = useCallback(
    (path: string) => {
      setOverrides(current => {
        const node = findNode(item.nodes, path)
        const next = !(current[path] ?? defaultOpen(node, path, item.defaultOpenDepth))
        return { ...current, [path]: next }
      })
    },
    [item],
  )

  return (
    <div
      className="dsh-genui-tree"
      data-compact={item.compact ? '' : undefined}
      role="tree"
      aria-label={item.title ?? '树'}
    >
      {item.title !== undefined ? <div className="dsh-genui-block-title">{item.title}</div> : null}
      {item.nodes.map((node, index) => (
        <TreeRow
          key={index}
          node={node}
          depth={0}
          path={`${index}`}
          mono={item.mono}
          compact={item.compact}
          isOpen={isOpen}
          onToggle={onToggle}
        />
      ))}
      {item.truncatedFrom !== undefined ? (
        <div className="dsh-genui-tree-truncated">已截断，原有 {item.truncatedFrom} 个节点</div>
      ) : null}
    </div>
  )
}

function defaultOpen(node: TreeNode | undefined, path: string, defaultOpenDepth: number): boolean {
  if (node === undefined) return false
  const depth = path.split(':').length - 1
  if (node.open !== undefined) return node.open
  return depth < defaultOpenDepth
}

function findNode(nodes: TreeNode[], path: string): TreeNode | undefined {
  let current: TreeNode | undefined = undefined
  let level: TreeNode[] = nodes
  for (const step of path.split(':')) {
    const index = Number(step)
    current = level[index]
    if (current === undefined) return undefined
    level = current.children ?? []
  }
  return current
}
