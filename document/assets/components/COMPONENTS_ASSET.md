# 这里有什么？

这份文档回答一个问题：dsh-genui 能在回复里画出哪些东西，每样长什么样。截图用的是和聊天页面相同的主题样式。你要写某个组件时，可以从 [组件写法索引](../../agents/README.md) 查字段定义、取值范围和例子。

## 怎么读

正文用浅色截图。你可以在下表点“深色”看同一个例子的深色版。两组截图分别放在 `light/` 和 `dark/`，文件名相同。

| 组件         | 截图                                                       |
| ------------ | ---------------------------------------------------------- |
| stat         | [浅色](light/stat.png) · [深色](dark/stat.png)             |
| table        | [浅色](light/table.png) · [深色](dark/table.png)           |
| compare      | [浅色](light/compare.png) · [深色](dark/compare.png)       |
| timeline     | [浅色](light/timeline.png) · [深色](dark/timeline.png)     |
| callout      | [浅色](light/callout.png) · [深色](dark/callout.png)       |
| markdown     | [浅色](light/markdown.png) · [深色](dark/markdown.png)     |
| quote        | [浅色](light/quote.png) · [深色](dark/quote.png)           |
| divider      | [浅色](light/divider.png) · [深色](dark/divider.png)       |
| chart · line | [浅色](light/chart-line.png) · [深色](dark/chart-line.png) |
| chart · bar  | [浅色](light/chart-bar.png) · [深色](dark/chart-bar.png)   |
| chart · pie  | [浅色](light/chart-pie.png) · [深色](dark/chart-pie.png)   |
| chart · scatter | [浅色](light/chart-scatter.png) · [深色](dark/chart-scatter.png) |
| chart · heatmap | [浅色](light/chart-heatmap.png) · [深色](dark/chart-heatmap.png) |
| chart · histogram | [浅色](light/chart-histogram.png) · [深色](dark/chart-histogram.png) |
| chart · box  | [浅色](light/chart-box.png) · [深色](dark/chart-box.png)   |
| chart · radar | [浅色](light/chart-radar.png) · [深色](dark/chart-radar.png) |
| computed（根字段） | [浅色](light/computed.png) · [深色](dark/computed.png)     |
| progress     | [浅色](light/progress.png) · [深色](dark/progress.png)     |
| tags         | [浅色](light/tags.png) · [深色](dark/tags.png)             |
| kv           | [浅色](light/kv.png) · [深色](dark/kv.png)                 |
| steps        | [浅色](light/steps.png) · [深色](dark/steps.png)           |
| list         | [浅色](light/list.png) · [深色](dark/list.png)             |
| plan         | [浅色](light/plan.png) · [深色](dark/plan.png)             |
| quiz         | [浅色](light/quiz.png) · [深色](dark/quiz.png)             |
| flashcards   | [浅色](light/flashcards.png) · [深色](dark/flashcards.png) |
| walkthrough  | [浅色](light/walkthrough.png) · [深色](dark/walkthrough.png) |
| code         | [浅色](light/code.png) · [深色](dark/code.png)             |
| terminal     | [浅色](light/terminal.png) · [深色](dark/terminal.png)     |
| diff         | [浅色](light/diff.png) · [深色](dark/diff.png)             |
| tree         | [浅色](light/tree.png) · [深色](dark/tree.png)             |
| range-map    | [浅色](light/range-map.png) · [深色](dark/range-map.png)   |
| flow         | [浅色](light/flow.png) · [深色](dark/flow.png)             |
| diagram      | [浅色](light/diagram.png) · [深色](dark/diagram.png)       |
| map          | [浅色](light/map.png) · [深色](dark/map.png)               |
| schematic    | [浅色](light/schematic.png) · [深色](dark/schematic.png)   |
| image        | [浅色](light/image.png) · [深色](dark/image.png)           |
| gallery      | [浅色](light/gallery.png) · [深色](dark/gallery.png)       |
| audio        | [浅色](light/audio.png) · [深色](dark/audio.png)           |
| video        | [浅色](light/video.png) · [深色](dark/video.png)           |
| math         | [浅色](light/math.png) · [深色](dark/math.png)             |
| preview      | [浅色](light/preview.png) · [深色](dark/preview.png)       |
| row          | [浅色](light/row.png) · [深色](dark/row.png)               |
| grid         | [浅色](light/grid.png) · [深色](dark/grid.png)             |
| section      | [浅色](light/section.png) · [深色](dark/section.png)       |
| tabs         | [浅色](light/tabs.png) · [深色](dark/tabs.png)             |
| accordion    | [浅色](light/accordion.png) · [深色](dark/accordion.png)   |
| 基础控件     | [浅色](light/controls.png) · [深色](dark/controls.png)     |
| 日期、时间、取色、数字和多选 | [浅色](light/fields.png) · [深色](dark/fields.png) |
| button       | [浅色](light/button.png) · [深色](dark/button.png)         |
| mermaid 围栏 | [浅色](light/mermaid.png) · [深色](dark/mermaid.png)       |
| drawio 围栏  | [浅色](light/drawio.png) · [深色](dark/drawio.png)         |

## 围栏

回复里写三种顶层 Markdown 围栏，浏览器端把它们渲染成卡片。围栏之外的正文照常走 Markdown。

| 围栏      | 里面写什么         | 适合什么                                     |
| --------- | ------------------ | -------------------------------------------- |
| `genui`   | 一段 JSON          | 下面全部组件，一张卡片里可以放多个           |
| `mermaid` | Mermaid 源码       | 流程图、时序图、状态图这类按关系自动排布的图 |
| `drawio`  | `mxGraphModel` XML | 要自己控制每个节点位置的架构图、分层图       |

![mermaid 围栏](light/mermaid.png)

![drawio 围栏](light/drawio.png)

你可以在 `genui` 围栏里写 `{"components": [{"type": "callout", "text": "以下为示例数据。"}]}`。`components` 至少要放一个有效组件，按数组顺序从上到下显示，容器和里面的组件合计最多 50 个。根对象里还可以用 `state` 放控件的初始值，用 `computed` 放计算公式。

## 展示

把结论、数字、一段经过放进卡片。

### stat

指标卡。`label` 与 `value` 至少一个非空，相邻的 stat 会排在同一行。`spark` 是一串数字，至少两个，在右边画一条迷你趋势线。`tone` 取 up、down、neutral、warning。

![stat](light/stat.png)

### table

数据表最多 12 列、200 行。单元格可以是字符串，也可以带状态标签、等宽字体和链接。你点列名就能排序，数字列按数值大小排，其他列按文字排。`search` 设为 `true` 时会显示筛选框。

你可以勾选行和列，复制选区或导出 CSV。选区有 1 到 60 行，且包含 1 到 5 列完整的数字时，还能转成柱状图或折线图。点“追问”可以带上选区里的数据提问，确认后才会发送。没勾选时，这些操作用的是当前可见的全部数据。

![table](light/table.png)

### compare

并排比较 2 到 4 个方案，`columns` 写方案名，`rows` 最多放 24 个对比项。你勾选“仅看不同”就能隐藏各方案取值相同的行。

![compare](light/compare.png)

### timeline

纵向时间线，每项有标题、时间、说明和状态，最多 60 项。步骤多于 6 个时用它代替 steps 更好读。

![timeline](light/timeline.png)

### callout

提示块，`tone` 取 info、success、warning、error，`text` 必填。

![callout](light/callout.png)

### markdown

卡片内的正文块，走宿主 Markdown 渲染，标题只到 h3，不开原始 HTML。`variant` 写 `compact` 用小一号字。

![markdown](light/markdown.png)

### quote

引用块，`text` 必填，`source` 是署名，`href` 可点。

![quote](light/quote.png)

### divider

分隔线，`label` 可选，有 label 时线中间嵌一个小标题。

![divider](light/divider.png)

## 图表

你用 `kind` 指定图表类型，`labels` 最多放 60 个标签，`series` 最多放 5 个数据系列。每个系列的 `values` 按标签顺序填写数字。点“查看表格”可以核对图里的数值。下图中的数字仅作示例。

### chart · line

折线图。你把图表最外层的 `values` 设为 `true`，折线末端就会标出最后一个值。

![chart · line](light/chart-line.png)

### chart · bar

柱状图。只有一个数据系列、标签不超过 14 个且柱子足够宽时，你把图表最外层的 `values` 设为 `true`，就能在柱顶看到数值。

![chart · bar](light/chart-bar.png)

### chart · pie

饼图。把 `donut` 设为 `true` 就能画成环形图，圆心显示合计。

![chart · pie](light/chart-pie.png)

### chart · scatter

散点图。你在 `labels` 里填数字横坐标，在每个系列的 `values` 里填对应的纵坐标。

![chart · scatter](light/chart-scatter.png)

### chart · heatmap

热力图。每个系列占一行，`labels` 是列名。你可以直接读格子里的数字，颜色越浓，数值越大。

![chart · heatmap](light/chart-heatmap.png)

### chart · histogram

直方图。你需要先按连续、等宽的区间统计样本数。`labels` 从小到大写区间，`series` 只放一组数据，按顺序填各区间的样本数。

![chart · histogram](light/chart-histogram.png)

### chart · box

箱线图。每个标签对应一组样本，你要按顺序提供 5 个系列：最小值、下四分位数、中位数、上四分位数和最大值。

![chart · box](light/chart-box.png)

### chart · radar

雷达图。你可以在 `labels` 里列出 3 到 12 个指标。各轴共用同一套刻度，从零开始，数值不能为负。

![chart · radar](light/chart-radar.png)

### computed

你可以在卡片根对象的 `computed` 里给计算结果起名，比如写 `"total": "price * count"`，再用 `{{total}}` 在文字里显示总价。你改动单价或数量，总价就会跟着变。

要让折线图、柱状图或散点图也跟着变，可以在对应的系列里用 `formula` 代替 `values`。公式直接写变量名，图表里的文字不替换 `{{key}}`。

![computed](light/computed.png)

## 进度与状态

### progress

进度条。`label` 和 `value` 必填，`max` 缺省 100，超出会被夹到边界。

![progress](light/progress.png)

### tags

一排状态标签，每项可以是字符串或带 `tone` 的对象，最多 24 个。

![tags](light/tags.png)

### kv

紧凑的键值表，放分支名、改动量、时间这类短元信息，最多 30 项。

![kv](light/kv.png)

### steps

横向步骤条，最多 12 步，每项有 `label` 和 `state`。

![steps](light/steps.png)

### list

带状态标记的清单，最多 40 项。

![list](light/list.png)

### plan

计划套件。顶部是完成度圆环，下面是阶段列表，每个阶段可以带工期、负责人、交付物和子任务。子任务能勾选，阶段能收起。最多 24 个阶段，每个阶段最多 10 条子任务。

![plan](light/plan.png)

## 练习与复习

### quiz

单选测验，`questions` 最多放 20 题，每题有 2 到 6 个选项。你选好后点“检查答案”，就能看到对错、解析和累计答对的题数。

![quiz](light/quiz.png)

### flashcards

记忆卡片，`front` 写正面，`back` 写背面，最多 40 张。你可以点击卡片翻面，用左右方向键换卡。

![flashcards](light/flashcards.png)

### walkthrough

分步解题，`steps` 最多放 20 步。每步都要写解答 `solution`，还可以加提示 `hint`，这样你就能先看提示，自己试过再展开解答。

![walkthrough](light/walkthrough.png)

## 技术内容

### code

源码块。`lines` 每行一个元素，最多 300 行。`highlight` 是要高亮的行号，`annotations` 是行注解，列在代码下方。

![code](light/code.png)

### terminal

终端记录。每行有 `kind`，取 cmd、out、err、note，最多 300 行。不解析 ANSI 转义，要颜色就拆不同 kind。

![terminal](light/terminal.png)

### diff

改前改后。`hunks` 每项含 `header` 和 `lines`，改哪几行由 JSON 给出，渲染器不算 diff。

![diff](light/diff.png)

### tree

层级树，适合设备树、文件树、依赖树。节点能带状态、徽标和链接，最多 200 个节点、20 层。

![tree](light/tree.png)

### range-map

字节布局、内存图。`total` 必填，`segments` 每段有偏移、长度、标签和颜色，最多 100 段。段之间允许空隙，重叠会报错。

![range-map](light/range-map.png)

### flow

分层流程图。`layers` 是二维数组，最多 8 层、60 个节点。`edges` 用节点的 `id` 引用，最多 120 条。不写坐标，布局自动算。

![flow](light/flow.png)

### diagram

把 Mermaid 图装进卡片，一张卡片最多 3 个。

![diagram](light/diagram.png)

### map

离线经纬度示意图。你可以用 `markers` 标地点，用 `routes` 和 `regions` 画路线和区域。放大后可以拖动查看。路线只连接给定的坐标，不提供道路导航。

![map](light/map.png)

### schematic

可拖动的示意图。你用 0 到 100 之间的 `x`、`y` 指定节点位置，用 `edges` 连线。加上 `steps` 后，切换步骤就能看到 `active` 指定的节点依次高亮。

![schematic](light/schematic.png)

### image

图片。`src` 只允许 http(s) 和站内路径，`data:` 不渲染。懒加载，点击打开原图。

![image](light/image.png)

### gallery

图集，`items` 最多放 24 张图片。每张都要写地址 `src` 和替代文字 `alt`。你点“加载图片”后，可以用缩略图切换图片，点主图放大。

![gallery](light/gallery.png)

### audio

音频播放器。你可以用 `waveform` 提供波形数据，用 `captions` 添加带时间的字幕。点“加载音频”后，点字幕就能跳到对应位置。

![audio](light/audio.png)

### video

视频播放器。你点“加载视频”后可以在卡片里播放。和音频一样，`captions` 里的 `time` 以秒为单位，按时间从早到晚填写，不能重复。

![video](light/video.png)

### math

LaTeX 公式。`display` 默认 true 独占一行，写 false 是行内。渲染引擎首次出现时才加载。

![math](light/math.png)

### preview

沙箱里的 HTML 预览。脚本可以跑，但碰不到聊天页面、cookie 和会话。`height` 范围 80 到 800。

![preview](light/preview.png)

## 布局

没有容器时组件排成一列。容器嵌套最多 3 层，超过的会平铺。

### row

横向排列。`gap` 取 s、m、l，`align` 取 start、center、end、stretch，`wrap` 默认 true，窄屏自动换行。

![row](light/row.png)

### grid

网格分栏，`columns` 取 2 到 4。窄屏退化成单列。

![grid](light/grid.png)

### section

带标题和一句说明的分节。

![section](light/section.png)

### tabs

选项卡，至少两页，最多 12 页。键盘左右能切。

![tabs](light/tabs.png)

### accordion

折叠面板。`multiple` 默认 true 各自独立，写 false 时一次只能开一个。

![accordion](light/accordion.png)

## 控件与按钮

你可以用 `stateKey` 指定控件读写卡片 `state` 里的哪一项，再用 `{{key}}` 在文字里引用它。改动控件只更新当前卡片，不会自动发消息。

### 基础控件

| 控件     | 作用                       |
| -------- | -------------------------- |
| select   | 下拉选                     |
| radio    | 单选                       |
| slider   | 滑块，`max` 必须大于 `min` |
| checkbox | 勾选框                     |
| input    | 文本框                     |

![下拉选、单选、滑块、勾选框和文本框](light/controls.png)

### 日期、时间、取色、数字和多选

| 控件        | 作用                                                        |
| ----------- | ----------------------------------------------------------- |
| date        | 选日期，格式为 `YYYY-MM-DD`                                 |
| time        | 选时间，格式为 `HH:mm`                                      |
| color       | 取色，格式为 `#rrggbb`                                      |
| number      | 输入数字，可以用 `min`、`max` 限定范围，用 `step` 指定步长 |
| multiselect | 勾选多项，选中的 `value` 用英文逗号连接，逗号后不加空格     |

![日期、时间、取色、数字和多选](light/fields.png)

### button

`action` 只有两种。`copy` 把 `text` 复制到剪贴板。`send` 先弹确认条，用户点“确认发送”之后才作为用户的消息排进会话，文本上限 4000 字符。

![button](light/button.png)

## 截图怎么来的

截图页在 `test/browser/gallery.tsx`，每个样本都用真实的 `GenUiCard` 渲染，主题样式是从 DSH 的 `dsh-client-ui-theme` 原样复制的两份 token 样式表。重新生成：

```bash
pnpm run build
node test/browser/gallery.mjs
```

`pnpm run build` 要先跑，因为截图页从 `dist/assets/` 加载 mermaid、katex 和 drawio 三个引擎，路径和线上一样。脚本会先用无头 Chromium 量每个样本的内容高度，再按量的高度截图，哪个样本渲染出错会直接报错停下，不会把错误卡片当成结果留下来。

主题样式更新后，重新复制一份：

```bash
cp "$DSH_INSTALL_DIR"/node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/{base,design-platform}.css test/browser/theme/
```
