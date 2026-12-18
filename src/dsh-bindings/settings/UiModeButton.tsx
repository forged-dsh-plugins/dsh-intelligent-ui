import React from 'react'
import { USAGE_MODES, type UsageMode } from '../../config/settings.js'
import { settingsStore, type SettingsStore } from './browser.js'

const LABELS: Record<UsageMode, { name: string; hint: string }> = {
  active: { name: '积极', hint: '多用表格、图表、流程图和调参控件' },
  moderate: { name: '适中', hint: '默认文字回答，被要求时才出卡片' },
  off: { name: '关闭', hint: '不再提示模型使用，已有卡片照常渲染' },
}

export interface UiModeButtonProps {
  store?: SettingsStore
}

/**
 * Compact preference pill for the composer tool row.
 *
 * It occupies the `conversation.input.right` seat, so it sits beside the other
 * compact controls just before the submit action. The panel is absolutely
 * positioned inside the wrapper and opens upward: the tool row sets
 * `container-type: inline-size`, which is layout containment and does not clip.
 */
export function UiModeButton({ store = settingsStore }: UiModeButtonProps): React.ReactElement {
  const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const [open, setOpen] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const panelId = React.useId()

  React.useEffect(() => {
    const release = store.retain()
    void store.load()
    return release
  }, [store])

  React.useEffect(() => {
    if (!open) return
    void store.refresh(true)
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (target instanceof Node && rootRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, store])

  const ready = state.mode !== null
  const modeName = state.mode === null ? null : LABELS[state.mode].name
  const text = state.load === 'error' ? '界面 · 未读取' : modeName === null ? '界面 · …' : `界面 · ${modeName}`
  const canOpen = ready || state.load === 'error'

  const onTriggerClick = (): void => {
    if (!canOpen) return
    setOpen(value => !value)
  }

  return (
    <div
      ref={rootRef}
      className="dsh-genui-mode"
      data-open={open ? '' : undefined}
      onClick={event => event.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        className="dsh-genui-mode-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`界面卡片使用倾向：${modeName ?? (state.load === 'error' ? '未读取' : '读取中')}`}
        disabled={!canOpen}
        data-error={state.load === 'error' ? '' : undefined}
        data-saving={state.saving ? '' : undefined}
        onClick={onTriggerClick}
      >
        <span className="dsh-genui-mode-dot" aria-hidden="true" />
        {text}
      </button>
      {open ? (
        <div id={panelId} className="dsh-genui-mode-panel" role="dialog" aria-label="界面卡片使用倾向">
          {state.mode === null ? (
            <div className="dsh-genui-mode-note" role="alert">
              {state.loadError ?? '读取设置失败'}
              <button type="button" className="dsh-genui-btn" onClick={() => void store.load()}>
                重试
              </button>
            </div>
          ) : (
            <div role="radiogroup" aria-label="使用倾向" className="dsh-genui-mode-group">
              {USAGE_MODES.map(mode => (
                <label key={mode} className="dsh-genui-mode-option" data-checked={state.mode === mode ? '' : undefined}>
                  <input
                    type="radio"
                    name={`${panelId}-mode`}
                    value={mode}
                    checked={state.mode === mode}
                    onChange={() => store.setMode(mode)}
                  />
                  <span className="dsh-genui-mode-text">
                    <span className="dsh-genui-mode-name">{LABELS[mode].name}</span>
                    <span className="dsh-genui-mode-hint">{LABELS[mode].hint}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <div className="dsh-genui-mode-foot" aria-live="polite">
            {state.saveError !== null ? (
              <span className="dsh-genui-mode-error" role="alert">
                保存失败，已恢复原设置：{state.saveError}
              </span>
            ) : state.saving ? (
              <span>保存中……</span>
            ) : (
              <span>对所有会话生效，从下一次请求开始。</span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
