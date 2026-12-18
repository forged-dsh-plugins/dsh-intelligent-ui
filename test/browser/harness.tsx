/** Browser harness: mount one card in a real DOM so thrown errors surface. */
import React from 'react'
import { createRoot } from 'react-dom/client'
import { DrawioCard } from '../../src/components/drawio/DrawioCard'
import { ensureStyles } from '../../src/styles'

const xml = `<mxGraphModel dx="800" dy="600" grid="0" page="1" pageScale="1" pageWidth="420" pageHeight="260" math="0" shadow="0">
  <root>
    <mxCell id="0" />
    <mxCell id="1" parent="0" />
    <mxCell id="a" value="提需求" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EEF4FF;strokeColor=#2563EB;fontColor=#1F2328;" vertex="1" parent="1">
      <mxGeometry x="30" y="30" width="120" height="60" as="geometry" />
    </mxCell>
    <mxCell id="b" value="选方案" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F3F0FF;strokeColor=#7C3AED;fontColor=#1F2328;" vertex="1" parent="1">
      <mxGeometry x="30" y="150" width="120" height="60" as="geometry" />
    </mxCell>
    <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#2563EB;" edge="1" parent="1" source="a" target="b">
      <mxGeometry relative="1" as="geometry" />
    </mxCell>
  </root>
</mxGraphModel>`

function App(): React.ReactElement {
  return (
    <div style={{ maxWidth: 820, padding: 24 }}>
      <DrawioCard code={xml} streaming={false} t={key => key} />
    </div>
  )
}

ensureStyles()
const container = document.getElementById('root')
if (container !== null) createRoot(container).render(<App />)
