# genui 组件索引

你在 DSH Web 回复里写 Markdown 围栏，dsh-genui 会把它显示成卡片或图。`genui` 有 49 种组件，按下表选一篇读就行。围栏外照常写 Markdown。

## 什么时候用组件

全局使用倾向分三档，宿主会在每次请求里把当前档位告诉你：

- **积极**：对比、趋势、流程、多参数选择这类场景里主动使用组件，不必等用户开口。
- **适中**：只在用户明确要求图表、表格、示意图、交互卡片或调参界面时使用。
- **关闭**：宿主不再给出使用提示，这时只在用户明确点名要某种卡片时才写围栏。

无论哪一档，用户当前这条消息里的明确要求优先于全局倾向。用户要纯文字，就写纯文字。简单问题简短回答，不要为了用组件编造数据，也不要把同一份内容在正文、表格和图表里各写一遍。

写文件和改文件不需要组件，write 与 edit 工具调用已经有专用的文件卡，正常调用工具即可。

## 围栏的通用规则

- 只有顶层围栏会被渲染。围栏开头是三个或更多反引号（或波浪线），后面紧跟围栏名。不要把它再包进另一层代码围栏，也不要缩进超过三个空格。
- 围栏名只有三个：`genui`、`mermaid`、`drawio`，全部小写。
- 普通正文照常流式显示。genui 围栏在整条消息结束前只显示等待提示，消息结束后校验通过的卡片才会出现。mermaid 和 drawio 围栏由各自的渲染器处理，不走这套校验。

## 按任务选组件和围栏

| 用户要做什么 | 组件或写法 | 按需读取 |
| --- | --- | --- |
| 写第一张卡片，了解全屏和刷新后恢复的条件 | `components`、`state`、`computed` | [围栏与卡片结构][card] |
| 看指标、筛选表格、勾选行列后导出或追问 | stat、table、timeline、callout、markdown、quote、divider | [展示组件][display] |
| 看趋势、分布、占比或相关性，切到表格核对原值 | chart 的 8 种 `kind` | [图表][chart] |
| 改参数立即重算结果、重画曲线 | `computed`、`{{key}}`、`series[].formula` | [实时计算][formula] |
| 输入文字、数字、日期、时间、颜色，单选或多选，确认后发回对话 | input、number、date、time、color、slider、checkbox、select、radio、multiselect、button | [控件与按钮][controls] |
| 排计划或路线图、勾子任务、看进度 | plan、steps、progress、tags、kv、list | [进度与状态][status] |
| 只看方案差异、自测、翻卡复习、分步解题 | compare、quiz、flashcards、walkthrough | [对比与练习][learning] |
| 看图集、听录音、按字幕跳转视频 | gallery、audio、video | [媒体][media] |
| 按经纬度标地点和路线，或拖动节点、分步高亮 | map、schematic | [地图与交互示意图][spatial] |
| 看源码、命令输出、树、字节布局、带状态的流程图、单图、排版公式或 HTML 预览 | code、terminal、diff、tree、range-map、flow、diagram、image、math、preview | [技术内容组件][technical] |
| 并排、分栏、分节、切换或折叠面板 | row、grid、section、tabs、accordion | [布局容器][layout] |
| 把多个组件组合成一张卡片 | `genui` 示例 | [场景搭配][recipes] |
| 单独画流程、时序、调用关系 | `mermaid` 围栏内写 Mermaid 源码 | [Mermaid 围栏][mermaid] |
| 精确摆放架构图中的图形 | `drawio` 围栏内写 mxGraphModel XML | [drawio 围栏][drawio] |
| 修正校验失败的卡片 | 只重发失败的完整围栏 | [自动检查与修正][check] |

## 发送前自查

- 围栏名拼写正确，已经闭合，没有被包进别的代码围栏里。
- JSON 与 XML 合法，没有注释，没有结尾多余的逗号。
- 每张 genui 卡片至少有一个有效组件，字段名和类型符合对应文档的定义。
- 你能说明数字的来源。演示值和假设要标明，不能当成实测结果。
- 按钮只用了 copy 或 send，send 的文字确实是一条用户愿意发出的消息。
- 正文没有把卡片里的内容原样重复一遍。

[card]: genui/fence-and-card.md
[display]: genui/components-display.md
[chart]: genui/components-chart.md
[formula]: genui/formula.md
[controls]: genui/components-controls.md
[status]: genui/components-status.md
[learning]: genui/components-learning.md
[media]: genui/components-media.md
[spatial]: genui/components-spatial.md
[technical]: genui/components-technical.md
[layout]: genui/components-layout.md
[recipes]: genui/recipes.md
[mermaid]: mermaid/fence.md
[drawio]: drawio/fence.md
[check]: genui/post-check.md
