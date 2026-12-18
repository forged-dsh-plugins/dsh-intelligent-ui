import { useCallback, useState } from 'react'
import { MAX_SEND_CHARS } from '../config/endpoints'
import { label, type Translate } from '../components/markdown-labels'
import { copyText } from './use-copy'

export function useCardActions(onSend: ((text: string) => Promise<void>) | undefined, t: Translate | undefined) {
  const [pendingLabel, setPendingLabel] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<{ text: string; actionLabel: string } | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const requestAction = useCallback(
    (action: 'send' | 'copy', text: string, actionLabel: string) => {
      if (action === 'copy') {
        void copyText(text).then(ok =>
          setNotice(
            ok
              ? { kind: 'ok', text: label(t, 'ui.copied', '已复制') }
              : { kind: 'error', text: label(t, 'ui.copyFailed', '无法写入剪贴板') },
          ),
        )
        return
      }
      if (onSend === undefined) {
        setNotice({ kind: 'error', text: label(t, 'ui.noSession', '这个界面没有绑定会话') })
        return
      }
      // Never queue a model-authored prompt on one click: show the exact text first.
      setConfirming({ text: text.slice(0, MAX_SEND_CHARS), actionLabel })
      setNotice(null)
    },
    [onSend, t],
  )

  const confirmSend = useCallback(() => {
    if (confirming === null || onSend === undefined) return
    const body = confirming.text
    setPendingLabel(confirming.actionLabel)
    setConfirming(null)
    setNotice(null)
    void Promise.resolve()
      .then(() => onSend(body))
      .then(() => setNotice({ kind: 'ok', text: label(t, 'ui.sent', '已发到对话') }))
      .catch((cause: unknown) => {
        const message = cause instanceof Error ? cause.message : String(cause)
        setNotice({ kind: 'error', text: `${label(t, 'ui.sendFailed', '发送失败')}：${message}` })
      })
      .finally(() => setPendingLabel(null))
  }, [confirming, onSend, t])

  return {
    confirming,
    cancelSend: () => setConfirming(null),
    confirmSend,
    notice,
    pendingLabel,
    requestAction,
  }
}
