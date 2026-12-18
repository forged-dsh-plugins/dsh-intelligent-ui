import React from 'react'
import { createRoot } from 'react-dom/client'
import { GenUiCard } from '../../src/components/card/GenUiCard'
import { ensureStyles } from '../../src/styles'

const code = JSON.stringify({
  state: { name: '', priority: 'quick' },
  components: [
    { type: 'input', label: '任务名', stateKey: 'name', placeholder: '比如：修一下图表的图例' },
    { type: 'radio', label: '优先级', stateKey: 'priority', options: [{ value: 'quick', label: '马上做' }, { value: 'later', label: '排后面' }] },
    { type: 'stat', label: '当前输入', value: '{{name}}' },
    { type: 'table', title: '队列', search: true, columns: ['任务', '耗时', '状态'], rows: [['甲', '3', '完成'], ['乙', '1', '进行中'], ['丙', '2', '完成']] },
  ],
})

function App(): React.ReactElement {
  return (
    <div style={{ maxWidth: 680, padding: 24 }}>
      <GenUiCard code={code} streaming={false} t={key => key} />
    </div>
  )
}

ensureStyles()
const container = document.getElementById('root')
if (container !== null) createRoot(container).render(<App />)
