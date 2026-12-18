import React, { useState } from 'react'
import type { LearningItem } from '../../protocol/learning.js'

type Deck = Extract<LearningItem, { type: 'flashcards' | 'walkthrough' }>

export function StudyDeck({ item }: { item: Deck }) {
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const card = item.type === 'flashcards' ? item.cards[index] : undefined
  const step = item.type === 'walkthrough' ? item.steps[index] : undefined
  const count = item.type === 'flashcards' ? item.cards.length : item.steps.length
  const unit = card ? '张' : '步'

  function move(next: number) {
    if (next < 0 || next >= count) return
    setIndex(next)
    setRevealed(false)
    setShowHint(false)
  }

  function navigate(event: React.KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    move(index + (event.key === 'ArrowRight' ? 1 : -1))
  }

  return (
    <div className="dsh-genui-study" onKeyDown={count > 1 ? navigate : undefined}>
      <div aria-live="polite" aria-atomic="true" className="dsh-genui-study-content">
        {card && (
          <button
            type="button"
            className="dsh-genui-action dsh-genui-flashcard"
            aria-pressed={revealed}
            onClick={() => setRevealed(!revealed)}
          >
            <span className="dsh-genui-learn-note">{revealed ? '背面' : '正面'}</span>
            <span>{revealed ? card.back : card.front}</span>
            <span className="dsh-genui-learn-note">{revealed ? '翻回正面' : '翻看背面'}</span>
          </button>
        )}
        {step && (
          <>
            <strong>{`第 ${index + 1} 步 · ${step.title}`}</strong>
            <div className="dsh-genui-learn-bar">
              {step.hint && (
                <button
                  type="button"
                  className="dsh-genui-action"
                  aria-expanded={showHint}
                  onClick={() => setShowHint(!showHint)}
                >
                  {showHint ? '收起提示' : '查看提示'}
                </button>
              )}
              <button
                type="button"
                className="dsh-genui-action"
                aria-expanded={revealed}
                onClick={() => setRevealed(!revealed)}
              >
                {revealed ? '收起解答' : '查看解答'}
              </button>
            </div>
            {step.hint && showHint && <div className="dsh-genui-learn-note">{step.hint}</div>}
            {revealed && <div className="dsh-genui-step-solution">{step.solution}</div>}
          </>
        )}
      </div>
      {count > 1 && (
        <div className="dsh-genui-learn-bar">
          <button
            type="button"
            className="dsh-genui-action"
            aria-keyshortcuts="ArrowLeft"
            aria-disabled={index === 0}
            onClick={() => move(index - 1)}
          >
            上一{unit}
          </button>
          <span className="dsh-genui-learn-note" aria-live="polite">{`${index + 1} / ${count}`}</span>
          <button
            type="button"
            className="dsh-genui-action"
            aria-keyshortcuts="ArrowRight"
            aria-disabled={index === count - 1}
            onClick={() => move(index + 1)}
          >
            下一{unit}
          </button>
        </div>
      )}
    </div>
  )
}
