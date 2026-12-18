import React, { useState } from 'react'
import type { LearningItem } from '../../protocol/learning.js'
import { QuizBlock } from './QuizBlock.js'
import { StudyDeck } from './StudyDeck.js'

function CompareBlock({ item }: { item: Extract<LearningItem, { type: 'compare' }> }) {
  const [onlyDifferences, setOnlyDifferences] = useState(item.differencesOnly ?? false)
  const rows = item.rows.map(row => ({ ...row, differs: row.values.some(value => value !== row.values[0]) }))
  const differences = rows.filter(row => row.differs)
  const visible = onlyDifferences ? differences : rows

  return (
    <>
      <div className="dsh-genui-learn-bar">
        <span className="dsh-genui-learn-note">{`共 ${rows.length} 项，${differences.length} 项不同`}</span>
        <label className="dsh-genui-compare-switch">
          <input
            type="checkbox"
            checked={onlyDifferences}
            onChange={event => setOnlyDifferences(event.target.checked)}
          />
          仅看不同
        </label>
      </div>
      {visible.length === 0 ? (
        <div role="status">各方案的所有对比项都相同。</div>
      ) : (
        <table className="dsh-genui-compare" aria-label={item.title ?? '方案对比'}>
          <thead>
            <tr>
              <th scope="col">对比项</th>
              {item.columns.map(column => (
                <th scope="col" key={column}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, index) => (
              <tr key={index} data-different={row.differs || undefined}>
                <th scope="row">
                  {row.label}
                  {row.differs && <span className="dsh-genui-visually-hidden">（不同）</span>}
                </th>
                {row.values.map((value, i) => (
                  <td key={i}>
                    <span aria-hidden="true" className="dsh-genui-compare-column">
                      {item.columns[i]}
                    </span>
                    <span>{value}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

const labels = { compare: '方案对比', quiz: '小测验', flashcards: '记忆卡片', walkthrough: '分步解题' }

export function LearningBlock({ item }: { item: LearningItem }): React.ReactElement {
  const title = item.title ?? labels[item.type]
  return (
    <section className="dsh-genui-learning" aria-label={title}>
      <strong>{title}</strong>
      {item.type === 'compare' ? (
        <CompareBlock item={item} />
      ) : item.type === 'quiz' ? (
        <QuizBlock item={item} />
      ) : (
        <StudyDeck item={item} />
      )}
    </section>
  )
}
