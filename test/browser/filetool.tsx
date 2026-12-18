import React from 'react'
import { createRoot } from 'react-dom/client'
import { FileToolView } from '../../src/dsh-bindings/client/FileToolView'
import { ensureStyles } from '../../src/styles'

const lines = Array.from({ length: 40 }, (_, index) => `  const value${index} = compute(${index})`)
const before = ['function computeAll() {', ...lines, '  return values', '}'].join('\n')
const after = ['function computeAll() {', ...lines.map((line, index) => (index % 7 === 0 ? `  const value${index} = computeFast(${index})` : line)), '  return values', '}'].join('\n')

const args = { file_path: '/project/vite.config.ts', old_string: before, new_string: after }

function App(): React.ReactElement {
  return (
    <div style={{ maxWidth: 700, padding: 24 }}>
      <FileToolView
        toolName="edit"
        phase="result"
        block={{ args: { text: key => (args as Record<string, string>)[key], complete: () => true }, isError: false }}
        openFile={() => {}}
      />
    </div>
  )
}

ensureStyles()
const container = document.getElementById('root')
if (container !== null) createRoot(container).render(<App />)
