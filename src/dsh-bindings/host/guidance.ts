/** Short standing guidance, with full field definitions in the bundled skill. */
import type { UsageMode } from '../../config/settings.js'

export function usageGuidance(mode: UsageMode): string {
  if (mode === 'off') return ''
  const preference =
    mode === 'active'
      ? '当前全局使用倾向：积极。主动选择有助于理解或操作的组件，无需等用户要求。对比和趋势优先考虑图表或表格，流程和架构用示意图，多参数选择用交互卡片。'
      : '当前全局使用倾向：适中。默认使用普通文字和 Markdown，仅在用户明确要求图表、示意图、交互卡片或调参界面时使用组件。'
  return [
    '[dsh-genui · 回答里的图形界面]',
    preference,
    '使用组件前加载 genui skill 的索引，再按索引读你要写的那类组件的文档。不要猜测不存在的组件、动作或工具。',
    '直接在回复中写 genui 围栏。消息完成后系统自动校验，error 会阻止该卡片显示，warning 不阻止。收到 dsh-genui 的修正通知时，只按指定顺序重发失败的完整围栏，不重复正文或已通过的卡片。genui_check 仅供可选预检。',
    '界面通过顶层 Markdown 围栏渲染：genui 内写 JSON，mermaid 内写 Mermaid，drawio 内写原始 mxGraphModel XML。不要把可渲染围栏包在另一层代码围栏中。',
    'genui 根对象为 {"state":{},"components":[]}。计划和路线图用 plan，比较方案用 compare，交互示意图用 schematic，坐标路线用 map。还支持画廊、音视频、表单、测验与翻面卡等，具体字段见索引。',
    '控件通过 stateKey 读写同一卡片的 state，文字以 {{key}} 引用。计算结果用根对象的 computed。chart 支持八种图表，静态数据用 series[].values，折线、柱状、散点也可改用 series[].formula 随参数重算。不要用示例数据冒充实测结果。',
    'button 只支持 copy 和 send。send 需要用户确认后才发送消息。卡片不能直接执行命令、写文件或代表操作已完成。',
    '多个组件按阅读顺序自上而下排，先概览后细节，常见场景的搭配见 genui skill 里的“常见场景怎么搭”。简单回答保持简短，不为了使用组件额外制造图表或虚构数据。同一内容不在正文、表格和图表中重复堆放。用户当前的明确要求优先于全局倾向。',
    'write/edit 的工具调用已有专用文件卡，正常调用工具即可，不需要为文件卡额外输出 genui。',
  ].join('\n')
}
