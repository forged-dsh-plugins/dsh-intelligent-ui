import React from 'react'
import { createRoot } from 'react-dom/client'
import { GenUiCard } from '../../src/components/card/GenUiCard'
import { ensureStyles } from '../../src/styles'

const code = JSON.stringify({
  components: [
    { type: 'chart', kind: 'line', title: '一周输出速度', labels: ['一', '二', '三', '四', '五', '六', '日'], series: [{ name: 'tokens/s', values: [42, 55, 48, 61, 58, 72, 66] }], unit: 'tokens/s' },
    { type: 'chart', kind: 'bar', title: '各模型耗时', labels: ['DeepSeek', 'GLM', 'GPT-6'], series: [{ name: '秒', values: [12, 18, 9] }] },
    { type: 'chart', kind: 'pie', title: '调用分布', labels: ['读文件', '写文件', '命令'], series: [{ name: '次数', values: [52, 30, 18] }] },
    { type: 'stat', label: '总计', value: '100 次' },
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
