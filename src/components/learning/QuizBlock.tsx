import React, { useEffect, useId, useRef, useState } from 'react'
import type { LearningItem } from '../../protocol/learning.js'

export function QuizBlock({ item }: { item: Extract<LearningItem, { type: 'quiz' }> }) {
  const group = useId()
  const firstOption = useRef<HTMLInputElement>(null)
  const focusNext = useRef(false)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number>()
  const [answers, setAnswers] = useState<number[]>([])
  useEffect(() => {
    if (focusNext.current) {
      firstOption.current?.focus()
      focusNext.current = false
    }
  }, [index, answers])
  const current = item.questions[index]
  if (!current) return null

  const checked = answers[index] !== undefined
  const score = answers.filter((answer, i) => item.questions[i]?.answer === answer).length
  const last = index === item.questions.length - 1
  const correct = selected === current.answer

  function advance() {
    if (!checked) {
      if (selected !== undefined) setAnswers([...answers, selected])
      return
    }
    focusNext.current = true
    if (last) setAnswers([])
    setIndex(last ? 0 : index + 1)
    setSelected(undefined)
  }

  return (
    <>
      <fieldset className="dsh-genui-quiz">
        <legend>{`${index + 1} / ${item.questions.length} · ${current.question}`}</legend>
        {current.options.map((option, i) => (
          <label
            key={i}
            data-result={
              checked ? (i === current.answer ? 'correct' : i === selected ? 'wrong' : undefined) : undefined
            }
          >
            <input
              ref={i === 0 ? firstOption : undefined}
              type="radio"
              name={group}
              checked={selected === i}
              disabled={checked}
              onChange={() => setSelected(i)}
            />
            <span>{option}</span>
          </label>
        ))}
      </fieldset>
      <div role="status" aria-atomic="true" className="dsh-genui-quiz-feedback">
        {checked && (
          <>
            <strong>{correct ? '答对了。' : `正确答案是：${current.options[current.answer]}。`}</strong>
            <div>{current.explanation}</div>
          </>
        )}
      </div>
      <div className="dsh-genui-learn-bar">
        <span
          className="dsh-genui-learn-note"
          aria-live="polite"
        >{`${checked && last ? '测验完成' : `已答 ${answers.length} 题`}，答对 ${score} 题`}</span>
        <button type="button" className="dsh-genui-action" disabled={selected === undefined} onClick={advance}>
          {!checked ? '检查答案' : last ? '重新答题' : '下一题'}
        </button>
      </div>
    </>
  )
}
