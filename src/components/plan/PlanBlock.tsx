import React, { useState } from 'react'
import { interpolate } from '../../protocol/values'
import type { BlockProps } from '../card/context'
import { useCardStore } from '../card/use-card-values'

const PLAN_RING_RADIUS = 15
const PLAN_RING_LENGTH = 2 * Math.PI * PLAN_RING_RADIUS

/** Ring in the plan header: the share of the plan behind us. */
function PlanRing({ ratio }: { ratio: number }): React.ReactElement {
  const clamped = Math.max(0, Math.min(1, ratio))
  const percent = Math.round(clamped * 100)
  return (
    <div className="dsh-genui-plan-ring" role="img" aria-label={`完成 ${percent}%`}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle className="dsh-genui-plan-ring-track" cx="20" cy="20" r={PLAN_RING_RADIUS} />
        <circle
          className="dsh-genui-plan-ring-fill"
          cx="20"
          cy="20"
          r={PLAN_RING_RADIUS}
          strokeDasharray={`${PLAN_RING_LENGTH} ${PLAN_RING_LENGTH}`}
          strokeDashoffset={PLAN_RING_LENGTH * (1 - clamped)}
        />
      </svg>
      <span className="dsh-genui-plan-ring-value">{percent}%</span>
    </div>
  )
}

/**
 * A plan behaves like a small checklist on screen: ticking a task updates the
 * phase counter and the header ring right away, and phases collapse so a long
 * plan stays skimmable. None of that talks to the model.
 */
export function PlanBlock({ item, state }: BlockProps<'plan'>): React.ReactElement {
  const { store } = useCardStore()
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const collapsible = item.items.map(
    entry => (entry.tasks?.length ?? 0) > 0 || entry.output !== undefined || entry.note !== undefined,
  )
  const hasCollapsible = collapsible.some(Boolean)
  const allCollapsed =
    hasCollapsible && item.items.every((_, index) => !collapsible[index] || collapsed[index] === true)

  let totalTasks = 0
  let doneTasks = 0
  item.items.forEach(entry => {
    entry.tasks?.forEach(task => {
      totalTasks += 1
      if (store.isChecked(task)) doneTasks += 1
    })
  })
  const donePhases = item.items.filter(entry => entry.state === 'done').length
  const ratio = item.items.length === 0 ? 0 : totalTasks > 0 ? doneTasks / totalTasks : donePhases / item.items.length

  const toggleAll = (): void => {
    if (allCollapsed) {
      setCollapsed({})
      return
    }
    const next: Record<string, boolean> = {}
    item.items.forEach((_, index) => {
      if (collapsible[index]) next[index] = true
    })
    setCollapsed(next)
  }

  return (
    <div className="dsh-genui-plan">
      <div className="dsh-genui-plan-head">
        <div className="dsh-genui-plan-heading">
          {item.title !== undefined ? (
            <div className="dsh-genui-plan-title">{interpolate(item.title, state)}</div>
          ) : null}
          {item.goal !== undefined ? <div className="dsh-genui-plan-goal">{interpolate(item.goal, state)}</div> : null}
          <div className="dsh-genui-plan-counts">
            <span>
              {donePhases}/{item.items.length} 阶段
            </span>
            {totalTasks > 0 ? (
              <span>
                {doneTasks}/{totalTasks} 任务
              </span>
            ) : null}
            {item.deadline !== undefined ? (
              <span className="dsh-genui-plan-deadline">截止 {interpolate(item.deadline, state)}</span>
            ) : null}
          </div>
        </div>
        <div className="dsh-genui-plan-side">
          <PlanRing ratio={ratio} />
          {hasCollapsible ? (
            <button type="button" className="dsh-genui-plan-toggle-all" onClick={toggleAll}>
              {allCollapsed ? '展开全部' : '收起全部'}
            </button>
          ) : null}
        </div>
      </div>
      <ol className="dsh-genui-plan-items">
        {item.items.map((entry, index) => {
          const tasks = entry.tasks ?? []
          const phaseChecked = tasks.filter(store.isChecked).length
          const bodyVisible = collapsible[index] && collapsed[index] !== true
          const rowContent = (
            <>
              <span className="dsh-genui-plan-dot" aria-hidden />
              <span className="dsh-genui-plan-main">
                <span className="dsh-genui-plan-label">{interpolate(entry.label, state)}</span>
                {entry.owner !== undefined ? (
                  <span className="dsh-genui-plan-owner">{interpolate(entry.owner, state)}</span>
                ) : null}
                {entry.time !== undefined ? (
                  <span className="dsh-genui-plan-time">{interpolate(entry.time, state)}</span>
                ) : null}
                {tasks.length > 0 ? (
                  <span className="dsh-genui-plan-phase-count">
                    {phaseChecked}/{tasks.length}
                  </span>
                ) : null}
                {collapsible[index] ? (
                  <span className="dsh-genui-plan-chevron" aria-hidden>
                    ▾
                  </span>
                ) : null}
              </span>
            </>
          )
          return (
            <li key={index} className="dsh-genui-plan-item" data-state={entry.state}>
              {collapsible[index] ? (
                <button
                  type="button"
                  className="dsh-genui-plan-row"
                  aria-expanded={bodyVisible}
                  onClick={() => setCollapsed(current => ({ ...current, [index]: current[index] !== true }))}
                >
                  {rowContent}
                </button>
              ) : (
                <div className="dsh-genui-plan-row">{rowContent}</div>
              )}
              {collapsible[index] ? (
                <div className="dsh-genui-plan-body" data-open={bodyVisible ? '' : undefined}>
                  <div className="dsh-genui-plan-body-inner">
                    {entry.output !== undefined ? (
                      <div className="dsh-genui-plan-output">
                        <span className="dsh-genui-plan-field">交付</span>
                        {interpolate(entry.output, state)}
                      </div>
                    ) : null}
                    {entry.note !== undefined ? (
                      <div className="dsh-genui-plan-note">
                        <span className="dsh-genui-plan-field">备注</span>
                        {interpolate(entry.note, state)}
                      </div>
                    ) : null}
                    {tasks.length > 0 ? (
                      <div className="dsh-genui-plan-tasks">
                        {tasks.map((task, taskIndex) => {
                          const done = store.isChecked(task)
                          return (
                            <label
                              key={taskIndex}
                              className="dsh-genui-plan-task"
                              data-checked={done ? '' : undefined}
                              data-state={task.state}
                            >
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={event => store.setChecked(task, event.target.checked)}
                              />
                              <span className="dsh-genui-plan-box" aria-hidden />
                              <span className="dsh-genui-plan-task-text">{interpolate(task.text, state)}</span>
                            </label>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
