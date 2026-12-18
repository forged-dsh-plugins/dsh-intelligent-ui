/**
 * Component gallery: one real card per specimen, themed by the URL.
 *
 * The theme stylesheets are the Harness's own token files, loaded verbatim, so
 * the screenshots carry the same colours a live chat shows. Each specimen is
 * addressed by `?shot=<id>` so the runner can crop one card at a time.
 */
import React, { useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { harnessThemeCss } from './harness-theme'
import { GenUiCard } from '../../src/components/card/GenUiCard'
import { DrawioCard } from '../../src/components/drawio/DrawioCard'
import { MermaidCard } from '../../src/components/mermaid/MermaidCard'
import { validateGenUiFence } from '../../src/post-check'
import { ensureStyles } from '../../src/styles'
import { interactiveSpecimens } from './interactive-specimens'
import { checkInteractions } from './interactions'

export interface Specimen {
  id: string
  title: string
  group: string
  note: string
  /** JSON for one genui card, or raw source for a mermaid / drawio fence. */
  source: string
  fence: 'genui' | 'mermaid' | 'drawio'
}

const card = (components: unknown[], state?: Record<string, unknown>): string =>
  JSON.stringify(state === undefined ? { components } : { state, components }, null, 2)

const svgData = (fill: string, text: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="200"><rect width="480" height="200" rx="14" fill="${fill}"/><text x="240" y="108" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#fff">${text}</text></svg>`,
  )}`

const reader = [
  'if (offset + length > size) {',
  '  return -1;',
  '}',
  'memcpy(dst, src + offset, length);',
  'return length;',
]

export const SPECIMENS: readonly Specimen[] = [
  ...interactiveSpecimens,
  // ---- display ----
  {
    id: 'stat',
    title: 'stat',
    group: '展示',
    fence: 'genui',
    note: '指标卡，相邻的会排在同一行。spark 画一条迷你趋势线。',
    source: card([
      {
        type: 'row',
        gap: 'm',
        components: [
          { type: 'stat', label: '首屏', value: '1.2s', tone: 'up', delta: '快 0.4s' },
          { type: 'stat', label: '包体积', value: '51 kB', tone: 'warning', note: 'gzip 后' },
          { type: 'stat', label: '近七次构建', value: '42s', spark: [62, 58, 51, 55, 47, 44, 42] },
        ],
      },
    ]),
  },
  {
    id: 'table',
    title: 'table',
    group: '展示',
    fence: 'genui',
    note: '选择行列后可以复制、导出 CSV、绘图或确认追问。',
    source: card([
      {
        type: 'table',
        title: '批次',
        search: true,
        columns: ['批次', '内容', '耗时（天）', '状态'],
        rows: [
          ['批 1', '机器内核', '3', { text: '已收工', tone: 'success' }],
          ['批 2', 'x86_64 解码器', '4', { text: '已收工', tone: 'success' }],
          ['批 3', '执行器最小闭环', '—', { text: '进行中', tone: 'info' }],
          ['批 4', '回归测试', '—', { text: '未开工', tone: 'neutral' }],
        ],
      },
    ]),
  },
  {
    id: 'timeline',
    title: 'timeline',
    group: '展示',
    fence: 'genui',
    note: '纵向时间线，用来还原一串有先后的经过。',
    source: card([
      {
        type: 'timeline',
        items: [
          { title: '升级依赖到 0.3.1', time: '09:12', tone: 'done' },
          { title: '构建开始失败', time: '09:20', tone: 'error', description: '同一份代码在 0.2.9 下是通的' },
          { title: '定位到导出变更', time: '09:41', tone: 'done', description: 'dot 改成了具名导出' },
          { title: '等回归结果', time: '10:05', tone: 'idle' },
        ],
      },
    ]),
  },
  {
    id: 'callout',
    title: 'callout',
    group: '展示',
    fence: 'genui',
    note: '提示块，四种 tone。',
    source: card([
      { type: 'callout', tone: 'info', title: '背景', text: '数字来自本机两次压测。' },
      { type: 'callout', tone: 'success', text: '两条回归用例都过了。' },
      { type: 'callout', tone: 'warning', text: '构建产物体积涨了 5.5 kB。' },
      {
        type: 'callout',
        tone: 'error',
        title: '构建在链接阶段断了',
        text: '依赖包 @acme/math 找不到导出的 dot 函数。',
      },
    ]),
  },
  {
    id: 'markdown',
    title: 'markdown',
    group: '展示',
    fence: 'genui',
    note: '卡片内的正文块，走宿主 Markdown 渲染。',
    source: card([
      {
        type: 'markdown',
        text: '### 结论\n\n**方案乙**快三成，但幅度随负载会缩小。冷启动差 210 ms，稳态差 75 ms。\n\n- 数据来自两次压测\n- 生产硬件要重测\n\n详细数字见下面的表。',
      },
      { type: 'markdown', variant: 'compact', text: '压测命令：`pnpm bench --runs 20`。' },
    ]),
  },
  {
    id: 'quote',
    title: 'quote',
    group: '展示',
    fence: 'genui',
    note: '引用块，带署名和可选链接。',
    source: card([
      {
        type: 'quote',
        text: '过早的优化是万恶之源。',
        source: 'Donald Knuth',
        href: 'https://en.wikipedia.org/wiki/Program_optimization',
      },
    ]),
  },
  {
    id: 'divider',
    title: 'divider',
    group: '展示',
    fence: 'genui',
    note: '分隔线，带 label 时中间嵌一个小标题。',
    source: card([
      { type: 'stat', label: '改动文件', value: '6' },
      { type: 'divider', label: '明细' },
      { type: 'list', items: ['schema.ts +180', 'GenUiCard.tsx +232'] },
      { type: 'divider' },
      { type: 'callout', tone: 'info', text: '重挂插件后硬刷新。' },
    ]),
  },
  // ---- chart ----
  {
    id: 'chart-line',
    title: 'chart · line',
    group: '图表',
    fence: 'genui',
    note: '折线图，末端标出最后一个值。',
    source: card([
      {
        type: 'chart',
        kind: 'line',
        title: '一周输出速度',
        labels: ['一', '二', '三', '四', '五', '六', '日'],
        series: [{ name: 'tokens/s', values: [42, 55, 48, 61, 58, 72, 66] }],
        unit: 'tokens/s',
        values: true,
      },
    ]),
  },
  {
    id: 'chart-bar',
    title: 'chart · bar',
    group: '图表',
    fence: 'genui',
    note: '柱状图，柱顶标数字。',
    source: card([
      {
        type: 'chart',
        kind: 'bar',
        title: '各模型耗时',
        labels: ['DeepSeek', 'GLM', 'GPT-6'],
        series: [{ name: '秒', values: [12, 18, 9] }],
        values: true,
      },
    ]),
  },
  {
    id: 'chart-pie',
    title: 'chart · pie',
    group: '图表',
    fence: 'genui',
    note: '饼图。donut 掏空后在中间显示合计。',
    source: card([
      {
        type: 'row',
        gap: 'm',
        components: [
          {
            type: 'chart',
            kind: 'pie',
            title: '调用分布',
            labels: ['读文件', '写文件', '命令'],
            series: [{ name: '次数', values: [52, 30, 18] }],
          },
          {
            type: 'chart',
            kind: 'pie',
            donut: true,
            title: '耗时份额',
            labels: ['模型', '工具', '等待'],
            series: [{ name: '分钟', values: [3, 5, 2] }],
          },
        ],
      },
    ]),
  },
  // ---- status ----
  {
    id: 'progress',
    title: 'progress',
    group: '进度与状态',
    fence: 'genui',
    note: '进度条，超出 max 会被夹到边界。',
    source: card([
      { type: 'progress', label: '整体进度', value: 2, max: 8, tone: 'info', note: '下一批是执行器最小闭环' },
      { type: 'progress', label: '回归用例', value: 45, max: 45, tone: 'success' },
      { type: 'progress', label: '磁盘', value: 91, tone: 'error' },
    ]),
  },
  {
    id: 'tags',
    title: 'tags',
    group: '进度与状态',
    fence: 'genui',
    note: '一排状态标签。',
    source: card([
      {
        type: 'tags',
        title: '各批状态',
        items: [
          { label: '已收工', tone: 'success' },
          { label: '进行中', tone: 'info' },
          { label: '待 review', tone: 'warning' },
          { label: '粗排', tone: 'neutral' },
          { label: '失败', tone: 'error' },
        ],
      },
    ]),
  },
  {
    id: 'kv',
    title: 'kv',
    group: '进度与状态',
    fence: 'genui',
    note: '紧凑的键值表，放元信息。',
    source: card([
      {
        type: 'kv',
        title: '这次改动',
        items: [
          { key: '分支', value: 'main' },
          { key: '改动', value: '+412 −87' },
          { key: '文件', value: '6' },
          { key: '命令', value: 'pnpm build' },
        ],
      },
    ]),
  },
  {
    id: 'steps',
    title: 'steps',
    group: '进度与状态',
    fence: 'genui',
    note: '横向步骤条。',
    source: card([
      {
        type: 'steps',
        items: [
          { label: '设计', state: 'done' },
          { label: '实现', state: 'current', note: '批 3' },
          { label: '联调', state: 'todo' },
          { label: '验收', state: 'todo' },
        ],
      },
    ]),
  },
  {
    id: 'list',
    title: 'list',
    group: '进度与状态',
    fence: 'genui',
    note: '带状态标记的清单。',
    source: card([
      {
        type: 'list',
        title: '检查项',
        items: [
          { text: '类型检查', state: 'done', note: '0 个错误' },
          { text: '单测', state: 'done', note: '45 条通过' },
          { text: '构建产物', state: 'warning', note: '体积涨了 5.5 kB' },
          { text: 'smoke', state: 'error', note: '设置页没过' },
          { text: '发布', state: 'todo' },
        ],
      },
    ]),
  },
  {
    id: 'plan',
    title: 'plan',
    group: '进度与状态',
    fence: 'genui',
    note: '计划套件，顶部是完成度圆环，子任务可勾选。',
    source: card([
      {
        type: 'plan',
        title: '播放器重写大计划',
        goal: '替换掉旧实现并通过 45 条回归用例',
        deadline: '10 月 20 日',
        items: [
          {
            label: '阶段一 · 渲染内核',
            state: 'done',
            time: '3 天',
            owner: '渲染组',
            output: '新版渲染管线合入 main',
            tasks: [
              { text: '时间轴数据结构', state: 'done' },
              { text: '帧同步策略', state: 'done' },
            ],
          },
          {
            label: '阶段二 · 交互层',
            state: 'current',
            time: '2 天',
            output: '进度条与倍速可用',
            note: '依赖阶段一合入后才能开测',
            tasks: [{ text: '进度条拖拽', state: 'done' }, '倍速切换'],
          },
          { label: '阶段三 · 回归与切换', state: 'todo', time: '1 天', output: '45 条用例全绿后删旧代码' },
        ],
      },
    ]),
  },
  // ---- technical ----
  {
    id: 'code',
    title: 'code',
    group: '技术内容',
    fence: 'genui',
    note: '源码块，带高亮行和行注解。',
    source: card([
      {
        type: 'code',
        language: 'c',
        filename: 'reader.c',
        lines: reader,
        highlight: [1],
        annotations: [
          { line: 1, text: '先验边界，再读' },
          { line: 4, text: '返回实际读取长度' },
        ],
      },
    ]),
  },
  {
    id: 'terminal',
    title: 'terminal',
    group: '技术内容',
    fence: 'genui',
    note: '终端记录，cmd、out、err、note 四种行。',
    source: card([
      {
        type: 'terminal',
        title: '构建',
        lines: [
          { kind: 'cmd', text: 'pnpm build' },
          { kind: 'out', text: 'vite v7.3.7 building client environment...' },
          { kind: 'out', text: 'dist/client/client.js  199.48 kB │ gzip: 51.44 kB' },
          { kind: 'note', text: 'built in 559ms' },
          { kind: 'err', text: 'warning: mermaid.mjs over 500 kB, consider code-splitting' },
        ],
      },
    ]),
  },
  {
    id: 'diff',
    title: 'diff',
    group: '技术内容',
    fence: 'genui',
    note: '改前改后。改哪几行由 JSON 给出。',
    source: card([
      {
        type: 'diff',
        filename: 'config.ts',
        hunks: [
          {
            header: '@@ -1,4 +1,4 @@',
            lines: [
              { kind: 'ctx', text: 'import { join } from "node:path"' },
              { kind: 'del', text: 'const guide = "assets/genui-guide.md"' },
              { kind: 'add', text: 'const guide = "agents/README.md"' },
              { kind: 'ctx', text: 'export const base = join(root, guide)' },
            ],
          },
        ],
      },
    ]),
  },
  {
    id: 'tree',
    title: 'tree',
    group: '技术内容',
    fence: 'genui',
    note: '层级树，节点能带状态和徽标。',
    source: card([
      {
        type: 'tree',
        title: '固件工程',
        defaultOpenDepth: 3,
        nodes: [
          { label: 'boot/', state: 'done', children: [{ label: 'startup.S' }, { label: 'link.ld' }] },
          {
            label: 'kernel/',
            state: 'current',
            badge: '进行中',
            children: [
              { label: 'sched.c', state: 'done' },
              { label: 'mm.c', state: 'current' },
              { label: 'fs.c', state: 'todo' },
            ],
          },
          {
            label: 'drivers/',
            state: 'todo',
            children: [
              { label: 'uart.c', state: 'done' },
              { label: 'spi.c', state: 'todo' },
            ],
          },
          { label: 'tests/', state: 'error', note: '两条用例失败' },
        ],
      },
    ]),
  },
  {
    id: 'range-map',
    title: 'range-map',
    group: '技术内容',
    fence: 'genui',
    note: '字节布局，段之间允许空隙。',
    source: card([
      {
        type: 'range-map',
        title: '4 KiB Flash 分区',
        total: 4096,
        segments: [
          { offset: 0, length: 256, label: 'boot', tone: 'warning', note: '引导程序' },
          { offset: 512, length: 2048, label: 'app', tone: 'info' },
          { offset: 3072, length: 1024, label: 'fs', tone: 'success' },
        ],
      },
    ]),
  },
  {
    id: 'flow',
    title: 'flow',
    group: '技术内容',
    fence: 'genui',
    note: '分层流程图，节点带状态，布局自动算。',
    source: card([
      {
        type: 'flow',
        title: '发布流水线',
        direction: 'LR',
        layers: [
          [
            { id: 'lint', label: 'lint', state: 'done' },
            { id: 'test', label: 'test', state: 'done' },
          ],
          [{ id: 'build', label: 'build', state: 'current', badge: '进行中' }],
          [
            { id: 'stage', label: 'stage', state: 'todo' },
            { id: 'ship', label: 'ship', state: 'todo' },
          ],
        ],
        edges: [
          { from: 'lint', to: 'build' },
          { from: 'test', to: 'build' },
          { from: 'build', to: 'stage' },
          { from: 'build', to: 'ship', kind: 'dashed', label: '灰度' },
        ],
      },
    ]),
  },
  {
    id: 'diagram',
    title: 'diagram',
    group: '技术内容',
    fence: 'genui',
    note: '把 Mermaid 图装进卡片。',
    source: card([
      {
        type: 'diagram',
        title: '请求处理',
        format: 'mermaid',
        source: 'flowchart LR\n  A[收到请求] --> B{参数合法}\n  B -- 是 --> C[处理]\n  B -- 否 --> D[返回错误]',
      },
    ]),
  },
  {
    id: 'image',
    title: 'image',
    group: '技术内容',
    fence: 'genui',
    note: '图片，懒加载，点击打开原图。只允许 http(s) 和站内路径。',
    source: card([
      { type: 'image', src: '/gallery-sample.svg', alt: '示意图', caption: '站内路径的图片', width: '60%' },
    ]),
  },
  {
    id: 'math',
    title: 'math',
    group: '技术内容',
    fence: 'genui',
    note: 'LaTeX 公式，渲染引擎首次出现时才加载。',
    source: card([
      { type: 'math', tex: '\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}' },
      { type: 'math', display: false, tex: 'E = mc^2' },
    ]),
  },
  {
    id: 'preview',
    title: 'preview',
    group: '技术内容',
    fence: 'genui',
    note: '沙箱里的 HTML 预览，碰不到聊天页面。',
    source: card([
      {
        type: 'preview',
        title: '按钮设计稿',
        height: 160,
        interactive: false,
        source:
          '<style>body{margin:0;display:grid;place-items:center;height:100%;font-family:system-ui;background:#f6f8fa}button{padding:10px 22px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-size:15px;box-shadow:0 6px 16px rgba(37,99,235,.3)}</style><button>开始</button>',
      },
    ]),
  },
  // ---- layout ----
  {
    id: 'row',
    title: 'row',
    group: '布局',
    fence: 'genui',
    note: '横向排列，窄屏自动换行。',
    source: card([
      {
        type: 'row',
        gap: 'm',
        components: [
          { type: 'stat', label: '已实现', value: '1', note: 'M0' },
          { type: 'stat', label: '未开工', value: '5', note: 'M1–M5' },
          { type: 'stat', label: '进行中', value: '2' },
        ],
      },
    ]),
  },
  {
    id: 'grid',
    title: 'grid',
    group: '布局',
    fence: 'genui',
    note: '网格分栏，2 到 4 列。',
    source: card([
      {
        type: 'grid',
        columns: 2,
        gap: 'm',
        components: [
          {
            type: 'kv',
            title: '左栏',
            items: [
              { key: '分支', value: 'main' },
              { key: '提交', value: '+3' },
            ],
          },
          {
            type: 'list',
            title: '右栏',
            items: [
              { text: 'lint', state: 'done' },
              { text: 'test', state: 'done' },
            ],
          },
        ],
      },
    ]),
  },
  {
    id: 'section',
    title: 'section',
    group: '布局',
    fence: 'genui',
    note: '带标题和一句说明的分节。',
    source: card([
      {
        type: 'section',
        title: '读代码',
        description: '先看边界检查，再看解析',
        components: [{ type: 'code', language: 'c', lines: reader.slice(0, 3), highlight: [1] }],
      },
    ]),
  },
  {
    id: 'tabs',
    title: 'tabs',
    group: '布局',
    fence: 'genui',
    note: '选项卡。截图只显示起始页。',
    source: card([
      {
        type: 'tabs',
        items: [
          {
            label: '概览',
            components: [
              {
                type: 'row',
                gap: 'm',
                components: [
                  { type: 'stat', label: '用例', value: '45' },
                  { type: 'stat', label: '通过', value: '45', tone: 'up' },
                ],
              },
            ],
          },
          {
            label: '明细',
            components: [
              {
                type: 'list',
                items: [
                  { text: '类型检查', state: 'done' },
                  { text: '单测', state: 'done' },
                ],
              },
            ],
          },
          { label: '产物', components: [{ type: 'progress', label: '构建', value: 100 }] },
        ],
      },
    ]),
  },
  {
    id: 'accordion',
    title: 'accordion',
    group: '布局',
    fence: 'genui',
    note: '折叠面板。截图里第一项默认展开。',
    source: card([
      {
        type: 'accordion',
        items: [
          {
            label: '渲染内核',
            open: true,
            components: [
              {
                type: 'timeline',
                items: [
                  { title: '时间轴数据结构', tone: 'done' },
                  { title: '帧同步策略', tone: 'done' },
                ],
              },
            ],
          },
          { label: '交互层', components: [{ type: 'list', items: ['进度条拖拽', '倍速切换'] }] },
          { label: '回归与切换', components: [{ type: 'callout', tone: 'info', text: '45 条用例全绿后删旧代码。' }] },
        ],
      },
    ]),
  },
  // ---- controls ----
  {
    id: 'controls',
    title: 'select · radio · slider · checkbox · input',
    group: '控件与按钮',
    fence: 'genui',
    note: '五个控件读写同一张卡片的 state。截图是初始状态。',
    source: JSON.stringify(
      {
        state: { env: 'staging', region: 'cn', retries: 3, verbose: false, name: '' },
        components: [
          {
            type: 'row',
            gap: 'l',
            wrap: true,
            components: [
              {
                type: 'select',
                label: '目标环境',
                stateKey: 'env',
                options: [
                  { value: 'staging', label: '预发布' },
                  { value: 'prod', label: '生产' },
                ],
              },
              {
                type: 'radio',
                label: '发布区域',
                stateKey: 'region',
                options: [
                  { value: 'cn', label: '国内' },
                  { value: 'global', label: '海外' },
                ],
              },
            ],
          },
          { type: 'slider', label: '重试次数', stateKey: 'retries', min: 0, max: 10, step: 1 },
          { type: 'checkbox', label: '输出详细日志', stateKey: 'verbose' },
          { type: 'input', label: '备注', stateKey: 'name', placeholder: '比如：先灰度 10%' },
          { type: 'callout', tone: 'info', text: '当前：环境 {{env}}，重试 {{retries}} 次，详细日志 {{verbose}}。' },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'button',
    title: 'button',
    group: '控件与按钮',
    fence: 'genui',
    note: 'copy 和 send 两种。send 要用户在确认条上点头。',
    source: card([
      { type: 'button', label: '复制参数', action: 'copy', text: 'env=staging retries=3' },
      { type: 'button', label: '按这组参数继续', action: 'send', text: '请按环境 staging、重试 3 次继续。' },
    ]),
  },
  // ---- fences ----
  {
    id: 'mermaid',
    title: 'mermaid 围栏',
    group: '围栏',
    fence: 'mermaid',
    note: '独立的 mermaid 围栏。',
    source:
      '%%{init: {"sequence": {"mirrorActors": false}}}%%\nsequenceDiagram\n  participant C as 客户端\n  participant S as 服务端\n  C->>S: 请求 /api/items\n  S-->>C: 200 OK (12 items)\n  Note over C,S: 首次请求加载引擎',
  },
  {
    id: 'drawio',
    title: 'drawio 围栏',
    group: '围栏',
    fence: 'drawio',
    note: '手写坐标的 XML 示意图。',
    source: `<mxGraphModel pageWidth="420" pageHeight="260"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="提需求" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="30" y="40" width="120" height="60" as="geometry"/></mxCell><mxCell id="b" value="选方案" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="270" y="40" width="120" height="60" as="geometry"/></mxCell><mxCell id="c" value="实现" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="30" y="160" width="120" height="60" as="geometry"/></mxCell><mxCell id="d" value="验证" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="270" y="160" width="120" height="60" as="geometry"/></mxCell><mxCell id="e1" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e2" edge="1" parent="1" source="a" target="c"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e3" edge="1" parent="1" source="c" target="d"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e4" style="dashed=1;" edge="1" parent="1" source="b" target="d"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel>`,
  },
]

function installTheme(theme: string): void {
  for (const css of harnessThemeCss()) {
    const style = document.createElement('style')
    style.textContent = css
    document.head.appendChild(style)
  }
  if (theme === 'dark') document.body.setAttribute('data-ds-dark-theme', '')
}

function Card({ specimen }: { specimen: Specimen }): React.ReactElement {
  const t = useMemo((): React.ReactElement => {
    if (specimen.fence === 'genui') {
      const { block } = validateGenUiFence({ lang: 'genui', code: specimen.source, closed: true, start: 0, end: 0 })
      if (block === undefined) throw new Error(`specimen ${specimen.id} failed the post-check`)
      return (
        <GenUiCard
          code={specimen.source}
          validatedBlock={block}
          streaming={false}
          scope={{ sessionId: 'gallery', messageId: specimen.id, blockIndex: 0, fenceStart: 0 }}
          onSend={async () => { throw new Error('The gallery never sends messages') }}
        />
      )
    }
    if (specimen.fence === 'mermaid') return <MermaidCard code={specimen.source} streaming={false} />
    return <DrawioCard code={specimen.source} streaming={false} />
  }, [specimen])
  return t
}

const params = new URLSearchParams(location.search)
const theme = params.get('theme') === 'dark' ? 'dark' : 'light'
const only = params.get('shot')
const selected = only === null ? SPECIMENS : SPECIMENS.filter(specimen => specimen.id === only)
if (selected.length === 0) throw new Error(`unknown shot ${only}`)

installTheme(theme)
ensureStyles()

function App(): React.ReactElement {
  return (
    <main className="gallery" data-theme={theme}>
      {selected.map(specimen => (
        <section className="gallery-item" id={specimen.id} key={specimen.id} data-shot={specimen.id}>
          <header className="gallery-head">
            <span className="gallery-group">{specimen.group}</span>
            <h2 className="gallery-title">{specimen.title}</h2>
            <p className="gallery-note">{specimen.note}</p>
          </header>
          <div className="gallery-card" data-ready="false">
            <React.Suspense fallback={null}>
              <Card specimen={specimen} />
            </React.Suspense>
          </div>
        </section>
      ))}
    </main>
  )
}

const style = document.createElement('style')
style.textContent = `
  html, body { margin: 0; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
  body { font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif; }
  .gallery { display: flex; flex-direction: column; gap: 28px; padding: 20px; width: 780px; box-sizing: border-box; }
  .gallery-item { display: flex; flex-direction: column; gap: 10px; }
  .gallery-head { display: grid; grid-template-columns: auto 1fr; column-gap: 10px; row-gap: 2px; align-items: baseline; }
  .gallery-group { font-size: 12px; line-height: 18px; padding: 0 8px; border-radius: 9px; background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
  .gallery-title { margin: 0; font-size: 17px; line-height: 24px; font-weight: 600; }
  .gallery-note { grid-column: 1 / -1; margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
  .gallery-card { width: 740px; }
`
document.head.appendChild(style)

const root = createRoot(document.getElementById('root')!)
root.render(<App />)

// Every specimen reports its own readiness; engines (mermaid, katex, drawio) settle asynchronously.
async function settle(): Promise<void> {
  const deadline = Date.now() + 8000
  const boxes = (): Element[] => [...document.querySelectorAll('[data-ready]')]
  const stillRendering = (box: Element): boolean =>
    box.querySelectorAll('[data-streaming], .dsh-genui-pending').length > 0
  while (Date.now() < deadline && boxes().some(stillRendering)) {
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  // Give lazy engines time to lay out after the DOM stops changing: diagram
  // engines report done before their SVG has a final height. Timers rather than
  // requestAnimationFrame: a headless page that never repaints may never tick a frame.
  await new Promise(resolve => setTimeout(resolve, 400))
  if (params.has('interactions')) {
    await checkInteractions()
    document.documentElement.dataset.interactions = 'passed'
  }
  // This fixture only contains same-origin drawings served by gallery.mjs.
  if (only === 'gallery') {
    document.querySelector<HTMLButtonElement>('#gallery .dsh-genui-media-consent button')?.click()
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  await new Promise(resolve => setTimeout(resolve, 0))
  // A specimen that failed to render is a finding, not a screenshot to keep.
  // Name every failing shot in the title so the runner can refuse it.
  const broken = boxes()
    .filter(box => box.querySelectorAll('.dsh-genui-error, .dsh-genui-block-error').length > 0)
    .map(box => box.closest('[data-shot]')?.getAttribute('data-shot') ?? '?')
  for (const el of boxes()) el.setAttribute('data-ready', 'true')
  // The runner reads this back to size the screenshot window to the content.
  // Measure the rendered cards, not every descendant: an SVG can hold geometry
  // outside its viewBox, and those boxes report positions far below the visible art.
  const gallery = document.querySelector('.gallery')
  let content = 0
  gallery?.querySelectorAll('[data-ready]').forEach(el => {
    const rect = (el as HTMLElement).getBoundingClientRect()
    if (rect.height > 0) content = Math.max(content, rect.bottom)
  })
  content += 20
  document.title = broken.length === 0 ? `gallery ${Math.ceil(content)}` : `gallery broken: ${broken.join(', ')}`
  document.documentElement.setAttribute('data-gallery-ready', 'true')
}
void settle().catch((error: unknown) => {
  document.title = `gallery broken: settle threw ${String(error)}`
  document.documentElement.setAttribute('data-gallery-ready', 'true')
})

export {}
