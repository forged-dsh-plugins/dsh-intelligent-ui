import type { Specimen } from './gallery'

function example(id: string, group: string, note: string, spec: unknown): Specimen {
  return { id, title: id, group, note, source: JSON.stringify(spec, null, 2), fence: 'genui' }
}

function chart(kind: string, title: string, labels: string[], series: Record<string, number[]>): Specimen {
  return example(`chart-${kind}`, '图表', title, {
    type: 'chart',
    kind,
    labels,
    series: Object.entries(series).map(([name, values]) => ({ name, values })),
  })
}

export const interactiveSpecimens = [
  chart('scatter', '输入规模与计算耗时（示例）', ['1', '2', '2', '4', '6', '7', '10'], {
    耗时: [2, 7, 4, 8, 14, 11, 21],
  }),
  chart('heatmap', '每个时段的请求数（示例）', ['8:00', '10:00', '12:00', '14:00', '16:00'], {
    周一: [8, 40, 21, 32, 16],
    周二: [12, 26, 39, 23, 18],
    周三: [14, 44, 16, 17, 32],
  }),
  chart('histogram', '延迟分布，横轴单位为毫秒（示例）', ['0-10', '10-20', '20-30', '30-40', '40-50'], {
    频数: [6, 18, 12, 5, 2],
  }),
  chart('box', '不同任务的耗时分布（示例）', ['冷启动', '加载资源', '初始化'], {
    最小值: [1, 4, 8],
    下四分位数: [4, 9, 10],
    中位数: [7, 10, 16],
    上四分位数: [10, 15, 20],
    最大值: [12, 18, 22],
  }),
  chart('radar', '同一量程的多项评分（示例）', ['速度', '精度', '易用', '兼容', '续航'], {
    方案甲: [8, 6, 8, 5, 9],
    方案乙: [5, 9, 6, 9, 6],
  }),
  example('computed', '联动计算', '调节电阻时，时间常数和电容充电曲线一起更新。', {
    state: { r: 10 },
    computed: { tau: 'r/10' },
    components: [
      { type: 'slider', label: '电阻（kΩ）', stateKey: 'r', min: 1, max: 30 },
      { type: 'stat', label: '时间常数', value: '{{tau}} ms', note: '电容 100 nF，电源 3.3 V' },
      {
        type: 'chart',
        title: '充电时间（ms）与电压',
        kind: 'line',
        unit: 'V',
        labels: Array.from({ length: 11 }, (_, i) => String(i)),
        series: [{ name: '电压', formula: '3.3*(1-exp(-x/tau))' }],
      },
    ],
  }),
  example('fields', '表单', '日期、时间、数值、颜色和多选。', {
    state: { day: '2026-12-18', start: '16:00', count: 2, theme: '#3377cd', output: 'pdf' },
    components: [
      { type: 'date', label: '日期', stateKey: 'day' },
      { type: 'time', label: '开始时间', stateKey: 'start' },
      { type: 'number', label: '份数', min: 1, max: 10, step: 1, stateKey: 'count' },
      { type: 'color', label: '主题色', stateKey: 'theme' },
      {
        type: 'multiselect',
        label: '输出格式',
        stateKey: 'output',
        options: [{ value: 'pdf' }, { value: 'svg' }, { value: 'png' }],
      },
    ],
  }),
  example('compare', '方案对比', '隐藏相同项，只看差异。', {
    type: 'compare',
    title: '开发板选型示例',
    columns: ['基础版', '扩展版'],
    rows: [
      { label: '供电', values: ['5 V', '5 V'] },
      { label: '内存', values: ['2 GB', '4 GB'] },
      { label: '接口', values: ['USB', 'USB、以太网'] },
    ],
  }),
  example('quiz', '学习', '选择答案后查看解析。', {
    type: 'quiz',
    questions: [
      {
        question: '1 KiB 等于多少字节？',
        options: ['1000', '1024', '8192'],
        answer: 1,
        explanation: 'Ki 表示 2 的 10 次方。',
      },
    ],
  }),
  example('flashcards', '学习', '翻面查看解释。', {
    type: 'flashcards',
    title: '存储单位',
    cards: [
      { front: '1 MiB', back: '1,048,576 字节' },
      { front: '1 MB', back: '1,000,000 字节' },
    ],
  }),
  example('walkthrough', '学习', '按需显示每一步的提示和解答。', {
    type: 'walkthrough',
    title: '2 KiB 能存多少个 32 位整数？',
    steps: [
      { title: '把 2 KiB 换成字节', hint: '1 KiB 是 1024 字节。', solution: '2 × 1024 = 2048 字节。' },
      { title: '除以每个整数占用的字节数', solution: '2048 ÷ 4 = 512 个。' },
    ],
  }),
  example('map', '地图', '离线坐标示意，不提供道路导航。', {
    type: 'map',
    title: '采样路线示例',
    markers: [
      { id: 'a', label: '入口', lat: 30.02, lng: 120.01 },
      { id: 'b', label: '观测点', lat: 30.05, lng: 120.07 },
      { id: 'c', label: '出口', lat: 30.01, lng: 120.11 },
    ],
    routes: [{ label: '路线', points: ['a', 'b', 'c'] }],
    regions: [{ label: '采样区', points: ['a', 'b', 'c', { lat: 30, lng: 120.04 }] }],
  }),
  example('schematic', '交互示意图', '点击查看说明，也可以移动节点或切换步骤。', {
    type: 'schematic',
    title: '卡片校验与修正',
    nodes: [
      { id: 'msg', label: '助手消息', x: 15, y: 50 },
      { id: 'walk', label: '校验器', x: 40, y: 50 },
      { id: 'proj', label: '会话投影', x: 63, y: 25, note: '记下失败的围栏号' },
      { id: 'steer', label: 'steer 通知', x: 85, y: 25 },
      { id: 'card', label: '渲染卡片', x: 63, y: 75 },
      { id: 'fail', label: '显示失败', x: 85, y: 75 },
    ],
    edges: [
      { from: 'msg', to: 'walk', label: '围栏' },
      { from: 'walk', to: 'proj', label: '失败' },
      { from: 'proj', to: 'steer', label: '回合结束时' },
      { from: 'walk', to: 'card', label: '通过' },
      { from: 'walk', to: 'fail', label: 'error' },
    ],
    steps: [
      { label: '扫描', active: ['msg', 'walk'] },
      { label: '校验', active: ['walk', 'proj', 'card'] },
      { label: '通知模型', active: ['proj', 'steer'] },
    ],
  }),
  example('gallery', '媒体', '选择缩略图，点击主图放大。', {
    type: 'gallery',
    title: '配色示例',
    items: [
      { src: '/gallery-sample.svg', alt: '蓝色与紫色' },
      { src: '/gallery-green.svg', alt: '绿色与橙色' },
    ],
  }),
  example('audio', '媒体', '音频波形和可跳转字幕示例。', {
    type: 'audio',
    src: '/example.ogg',
    title: '录音示例',
    waveform: [
      0.1, 0.3, 0.6, 0.7, 0.4, 0.15, 0.2, 0.36, 0.5, 0.98, 0.85, 0.3, 0.1, 0.1, 0.3, 0.6, 0.7, 0.4, 0.15, 0.2, 0.36,
      0.5, 0.98, 0.85, 0.3, 0.1,
    ],
    captions: [
      { time: 0, text: '开场' },
      { time: 16, text: '介绍电路' },
    ],
  }),
  example('video', '媒体', '用户点击加载后才创建视频播放器。', {
    type: 'video',
    src: '/example.mp4',
    title: '接线演示',
    captions: [
      { time: 0, text: '检查电源' },
      { time: 30, text: '连接传感器' },
    ],
  }),
]
