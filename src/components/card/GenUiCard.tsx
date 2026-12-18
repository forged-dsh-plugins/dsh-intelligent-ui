/**
 * Structured reply card.
 *
 * One `genui` fence becomes one card holding any number of blocks plus, when
 * the fence declares controls, a small local state. Controls update the card
 * immediately without asking the model again. A `button` either copies the
 * rendered text or asks the embedding application to send a confirmed message.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { parseGenUi } from '../../protocol/schema'
import type { GenUiBlock } from '../../protocol/types'
import { label, type Translate } from '../markdown-labels'
import { useCopy } from '../../hooks/use-copy'
import { STREAM_INTERVAL_MS, usePacedValue } from '../../hooks/use-paced'
import { useCardActions } from '../../hooks/use-card-actions'
import { CardBody } from './CardBody'
import { cardStorageKey, createCardStore, type CardScope } from './card-storage'
import { CardStoreContext, useCardStore } from './use-card-values'
import { useCardFullscreen } from './use-card-fullscreen'

export interface GenUiCardProps {
  code: string
  streaming: boolean
  /** Use the exact normalized block approved by the caller, without parsing it again. */
  validatedBlock?: GenUiBlock
  /** Host-owned durable location. Omitted by standalone previews and transient replies. */
  scope?: CardScope
  onSend?: (text: string) => Promise<void>
  t?: Translate
}

function GenUiCardInner({
  code: incoming,
  streaming,
  validatedBlock,
  scope,
  ...props
}: GenUiCardProps): React.ReactElement {
  // An open fence changes on every delta. Rebuilding the whole card that often
  // costs more than it shows, so the running card follows a paced copy.
  const code = usePacedValue(incoming, streaming && !validatedBlock ? STREAM_INTERVAL_MS.card : 0)
  const block = useMemo(() => {
    if (validatedBlock) return validatedBlock
    const parsed = parseGenUi(code)
    return parsed.ok ? parsed.block : undefined
  }, [code, validatedBlock])
  const { sessionId, messageId, blockIndex, fenceStart } = scope ?? {}
  const location = useMemo(() => {
    if (streaming || !sessionId || !messageId || blockIndex === undefined || fenceStart === undefined) return undefined
    return { sessionId, messageId, blockIndex, fenceStart }
  }, [streaming, sessionId, messageId, blockIndex, fenceStart])
  const store = useMemo(() => {
    const memory = createCardStore(block?.components ?? [])
    return { memory, location, code }
  }, [block, location, code])

  useEffect(() => {
    if (!store.location || !store.memory.hasInputs) return
    let active = true
    void cardStorageKey(store.location, store.code)
      .then(key => {
        if (active && key) store.memory.connect(window.sessionStorage, key)
      })
      .catch(() => {
        // An inaccessible storage area or unavailable digest leaves the card in memory only.
      })
    return () => {
      active = false
    }
  }, [store])

  return (
    <CardStoreContext.Provider value={store.memory}>
      <CardSurface key={JSON.stringify(location)} code={code} validatedBlock={block} streaming={streaming} {...props} />
    </CardStoreContext.Provider>
  )
}

function CardSurface({ code, streaming, validatedBlock, onSend, t }: GenUiCardProps): React.ReactElement {
  const { store, snapshot } = useCardStore()
  const { card, trigger, expanded, toggle } = useCardFullscreen()
  const [showSource, setShowSource] = useState(false)
  const idPrefix = useId()
  const { copy, copied } = useCopy(code)
  const { confirming, cancelSend, confirmSend, notice, pendingLabel, requestAction } = useCardActions(onSend, t)
  const confirmation = useRef<HTMLDivElement>(null)
  const invalid = Object.keys(snapshot.drafts ?? {}).length > 0
  const guardAction: typeof requestAction = (...args) => {
    if (invalid) {
      card.current?.querySelector<HTMLInputElement>('input[aria-invalid=true]')?.focus()
      return
    }
    requestAction(...args)
  }
  useEffect(() => {
    if (!confirming || !confirmation.current) return
    const heading = confirmation.current
    const previous = heading.ownerDocument.activeElement
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'center' })
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [confirming])

  return (
    <div className="dsh-genui-card-shell">
      <div
        ref={card}
        className="dsh-genui-card"
        data-streaming={streaming || undefined}
        role={expanded ? 'dialog' : undefined}
        aria-modal={expanded || undefined}
        aria-label={expanded ? '全屏界面' : undefined}
        data-expanded={expanded || undefined}
      >
        <div className="dsh-genui-card-head">
          <span className="dsh-genui-card-title">{label(t, 'ui.title', '界面')}</span>
          <span className="dsh-genui-card-spacer" />
          {store.hasInputs &&
            (snapshot.saving || snapshot.error ? (
              <button
                type="button"
                className="dsh-genui-btn"
                title="停止保存，删除此卡片在当前标签页的记录并恢复初始值"
                onClick={() => {
                  cancelSend()
                  store.clear()
                }}
              >
                清除并重置
              </button>
            ) : (
              <button
                type="button"
                className="dsh-genui-btn"
                disabled={!snapshot.available || invalid}
                title={
                  snapshot.available
                    ? '刷新后恢复表单和计划勾选，仅存于此标签页。请勿保存敏感信息。'
                    : '此卡片暂时无法在当前标签页保存'
                }
                onClick={store.enable}
              >
                在此标签页保存
              </button>
            ))}
          <button type="button" className="dsh-genui-btn" onClick={() => setShowSource(value => !value)}>
            {showSource ? label(t, 'ui.showUi', '看界面') : label(t, 'ui.showSource', '看源码')}
          </button>
          <button type="button" className="dsh-genui-btn" onClick={copy}>
            {copied ? label(t, 'copied', '已复制') : label(t, 'copy', '复制')}
          </button>
          <button
            ref={trigger}
            type="button"
            className="dsh-genui-btn"
            onClick={toggle}
            aria-expanded={expanded}
            title={expanded ? '退出全屏（Esc）' : '全屏查看此卡片'}
          >
            {expanded ? '退出全屏' : '全屏'}
          </button>
        </div>
        {snapshot.error && (
          <div className="dsh-genui-notice dsh-genui-notice-error" role="alert">
            {snapshot.error}
          </div>
        )}
        <CardBody
          code={code}
          validatedBlock={validatedBlock}
          streaming={streaming}
          showSource={showSource}
          idPrefix={idPrefix}
          t={t}
          pendingLabel={pendingLabel}
          requestAction={guardAction}
        />
        {invalid && (
          <div className="dsh-genui-notice dsh-genui-notice-error" role="status">
            请修正数字输入，再复制参数或发送消息。无效的值不会保存。
          </div>
        )}
        {confirming !== null ? (
          <div className="dsh-genui-confirm">
            <div ref={confirmation} tabIndex={-1} className="dsh-genui-confirm-head">
              {label(t, 'ui.confirmTitle', '这条会作为你的消息发出去')}
            </div>
            <div className="dsh-genui-confirm-text">{confirming.text}</div>
            <div className="dsh-genui-confirm-actions">
              <button type="button" className="dsh-genui-action" disabled={invalid} onClick={confirmSend}>
                {label(t, 'ui.confirmSend', '确认发送')}
              </button>
              <button type="button" className="dsh-genui-btn" onClick={cancelSend}>
                {label(t, 'ui.cancel', '取消')}
              </button>
            </div>
          </div>
        ) : null}
        {notice !== null ? (
          <div role="status" className={`dsh-genui-notice ${notice.kind === 'error' ? 'dsh-genui-notice-error' : ''}`}>
            {notice.text}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Re-render only when this card's own inputs change. */
export const GenUiCard = React.memo(GenUiCardInner)
