# 架构

> 因为一些原因，我最终还是决定要求梳理一下这个插件的架构如何。

## dsh 是如何抽象一个插件的

dsh 认为，一个插件需要提供两个入口：

```
浏览器（每个人的页面）                      宿主（DSH 进程，一个）
┌─────────────────────────┐              ┌──────────────────────────────┐
│ client.js               │   GET 引擎   │ host/index.js                │
│  接管 assistant-step 渲染 │ ───────────▶ │  /dsh-genui/*  提供三个渲染引擎 │
│  输入框旁的使用倾向胶囊    │   GET/PUT    │  /dsh-genui/settings 全局设置  │
│  write/edit 的文件卡      │ ◀──────────▶ │                              │
│                         │   POST 授权   │  监听 agent/turn-stopping     │
│  卡片交互状态、标签页存储  │ ───────────▶ │    校验 → 通知模型修正         │
└─────────────────────────┘              │  注册 skill、tool、系统提示     │
                                         └──────────────────────────────┘
```

两半由 `package.json` 的两个导出指定：`.` 是 `dist/dsh-bindings/host/index.js`，`./client` 是 `dist/client/client.js`。`cordis.patch.yml` 只有一行，告诉 DSH 把这个包当一个叫 `genui` 的插件行插进 profile。

两半不共享运行时。`src/protocol/` 和 `src/post-check/` 是纯 TypeScript，被编译进两边的产物，各跑一份，这是它们不能引 React、Node 或 DSH 的原因。

## 目录与依赖方向

| 目录                    | 是什么                                                | 能引什么                                    |
| ----------------------- | ----------------------------------------------------- | ------------------------------------------- |
| `protocol/`             | 组件的类型、字段、上限、解析、公式                    | 只能相对路径和 `zod`                        |
| `post-check/`           | 校验器与诊断                                          | 同上                                        |
| `config/`               | 路径、上限、默认档位                                  | 无依赖                                      |
| `components/`           | 纯 React 组件，49 种按功能分目录                      | React、`protocol`、`hooks`、`styles`        |
| `hooks/`                | 通用 React 行为：节流、主题、复制、引擎加载           | React、`protocol`                           |
| `styles/`               | 一份内嵌的 CSS                                        | 无                                          |
| `dsh-bindings/client`   | 浏览器端和 DSH 接的地方：注册插槽、渲染入口、修正配对 | 上面全部，加 DSH 浏览器端的包               |
| `dsh-bindings/host`     | 宿主端和 DSH 接的地方：路由、事件、skill、tool        | `protocol`、`post-check`、`config`，加 Node |
| `dsh-bindings/settings` | 使用倾向的存取、持久化、胶囊按钮                      | 两边都有，按文件分                          |
| `third_party/`          | draw.io 查看器，原样使用                              | 不参与 lint                                 |

依赖只能往下走。ESLint 把这张表变成了四条规则，`components` 引 `dsh-bindings`、`protocol` 引 React，都是编译前的 lint 错误，不是 review 意见。

你可以在 Node 里直接测协议和校验规则。`pnpm test` 会运行 `test/pure/` 下的纯函数测试和 `test/view/` 下的渲染测试，不需要启动浏览器。

## 链路一：模型怎么知道该写什么

这发生在任何卡片出现之前。

宿主启动时 `host/index.ts` 的 `apply` 注册三样东西，每样包在 `ctx.inject([...])` 里，缺了对应的 DSH 服务就静默跳过，不会把别的拖垮：

- **系统提示**（`systemPrompt`）。`guidance.ts` 生成一段几百字的文字，告诉模型三种围栏的存在、全局倾向是哪一档、常用的组件名、写错会发生什么。`required: true` 让它每次请求都带上，`interpolate: false` 是因为组件语法本身用 `{{key}}`，不能让 DSH 当成模板变量替掉。
- **skill**（`skills`）。正文是 `document/agents/README.md` 这份索引，`resourceBase` 指向 `dist/agents/`。模型加载 skill 时只看到索引，索引按主题链到十几篇文档，模型按当前要写的东西再读对应那篇。这样一次加载是几 KB 而不是三十 KB。
- **工具**（`tools`）。`genui_check`，可选的预检。它和自动校验用同一个校验器，只是把诊断直接返回给模型，不走"写进回复再被拦"那一圈。

全局使用倾向存在 `~/.dsh/genui-settings.json`，宿主每次生成提示时重新读一遍，所以页面上切了档位，下一次请求就生效，不用重启。

## 链路二：一条回复怎么变成卡片

模型把回复流式吐出来，DSH 把它投成聊天节点，浏览器端 `client/index.tsx` 用优先级 -20 把自己注册成 `conversation.chat.node` 里 `assistant-step` 那个 key 的渲染器，盖掉 DSH 自带的那个。

之后每个助手节点都走 `AssistantStepView.tsx`：

1. **切块**。`protocol/fences.ts` 的 `scanFences` 扫顶层围栏，识别反引号和波浪线两种、三个以上字符、按长度匹配闭合。被包在别的代码块里的不认，缩进超过三格的不认。`splitFences` 把一段文字切成 Markdown 和围栏交替的片段。
2. **Markdown 片段**原样交给 DSH 的 `MarkdownText`，正文照常流式。
3. **围栏片段**按语言分三路：`mermaid` 给 `MermaidCard`，`drawio` 给 `DrawioCard`，`genui` 走下面的校验。

三个重引擎都不在启动包里。`mermaid.mjs` 7.6 MB、`katex.mjs` 1.8 MB、`drawio/viewer.min.js` 4.8 MB，由宿主的 `/dsh-genui/` 路由提供，加载器在第一次遇到对应围栏时才去拉。启动包 `client.js` 是 349 KB（未压缩，含全部 49 种组件和内嵌样式）。

## 链路三：校验是道门，两侧都守

这是整个插件里最要紧的一处设计。

一个 `genui` 围栏里的 JSON 要经过 `post-check/` 的校验才算数。`validateGenUiFence` 做四件事：围栏闭合了吗，非空吗，JSON 合法吗，每个字段认识吗、取值在范围内吗。返回的报告里 `error` 和 `warning` 分开，只有 `error` 拦。

同一份校验器在两个地方跑：

**浏览器端**，`AssistantStepView.tsx` 的 `CheckedCard`。围栏在整条消息结束前只显示“正在生成界面”，结束后才校验，通过就把校验器解析好的 `block` 直接交给 `GenUiCard`，不重新解析第二遍。不通过显示一行“组件生成失败”，源码也不给看。之所以要等整条消息结束，是因为一个已闭合的围栏后面可能还有内容，DSH 在流式期间给最后一个块传的 `streaming` 是假的。

**宿主端**，`host/post-check.ts`。它是一个 `sessionProjections` 单元，DSH 每提交一条 `assistant/message` 事件就调一次它的 `apply`。`apply` 是纯函数，只看事件内容，调同一个 `checkGenUiFence`，把失败的围栏编号和诊断记进状态。

两侧守的是不同的门：浏览器那侧守"用户看不到坏卡片"，宿主那侧守"模型知道自己写错了"。少了前者，错误卡片会出现在页面上；少了后者，卡片静默消失，模型以为成功了。

## 链路四：写错了怎么通知模型

回合快结束时，DSH 派发 `agent/turn-stopping`，等所有监听器返回才真正结束。宿主端的监听器这时候读投影状态：

- 有失败的围栏，且本回合修正次数没到上限（2 次），就调 `agent.steer(...)` 塞一条消息进下一步。DSH 会继续这个回合，模型看到通知，重写那几张卡片。
- 通知的 `source.kind` 是 `dsh-genui:post-check`，带着回合号、步骤号、原消息 id、失败围栏的编号列表。内容是"只按顺序重发第 2、3 张围栏，不要重复正文"，加每条诊断：围栏号、组件、JSON 路径、错误码、原因。
- 诊断有长度上限（3200 字符），失败围栏有数量上限（12 张），保证每张围栏至少分到第一条错误。
- 模型重发后，新消息里的围栏再过一遍校验，过了就把投影里的 `pending` 清掉。计数在 `user/message` 事件里累加，这个计数存在投影状态里，跟着会话日志走，重放历史时不会重复触发。

为什么不直接用 `inject`：`inject` 不唤醒模型，消息会躺在收件箱里等下一次用户说话。`followup` 开新回合，会把修正变成一条独立的回复。只有 `steer` 是"在这个回合里再走一步"。

浏览器端拿到修正后的消息，用 `repairs.ts` 把它配对回原位：读同一回合里 `source.kind` 是自己发的那些上下文消息，看它指向的原步骤和紧跟着的下一步，两边都对得上、围栏数对得上，才把修正版的围栏替换到原位置显示，修正消息本身的围栏藏起来。对不上就让修正版留在它自己的位置，宁可重复显示也不丢内容。

## 链路五：卡片里的交互

`GenUiCard` 是一张卡片的外壳，`CardBody` 按 `type` 分发到 49 个组件。

卡片有自己的状态，但不是 `useState`。`card-storage.ts` 的 `createCardStore` 是一个每张卡片一份的外部 store，控件通过 `useCardValues` 读写它。这么绕一圈是为了两件事：

**计算**。根对象的 `computed` 是一组公式，`protocol/formula.ts` 把它编译成函数。拖一下滑块，store 里的值变了，所有依赖它的 `computed` 和图表重算。公式是手写的递归下降解析器，只认算术运算和固定元数的数值函数（`abs`、`sqrt`、`min`、`max` 这些），没有属性访问，没有字符串，不会把用户输入当代码跑。长度 256 字符、96 个符号。

**标签页存储**。用户填了表单、勾了计划里的子任务，点"在此标签页保存"，store 把值写进 `sessionStorage`，刷新后恢复。存储 key 是 SHA-256(会话 id, 消息 id, 块序号, 围栏起点, 围栏源码)，这四个坐标由渲染器传进来，围栏里的任何字段都选不了自己的 key。存的是位置不是名字，所以两张内容一样的计划卡在不同面板里互不干扰。

`button` 只有两个动作。`copy` 把文本进剪贴板。`send` 先弹确认条，用户点了"确认发送"，浏览器端才 `POST /dsh-genui/action/authorize` 让宿主授权，通过了再通过 DSH 的 `sessions` 服务把消息排进当前会话。卡片碰不到命令、文件、工具。

## 解析器和校验器怎么找到同一个组件

当你在围栏里写下 `"type": "slider"`，解析器和校验器都会查 `src/protocol/schema.ts` 导出的组件注册表 `componentRegistry`。表里的键就是协议支持的组件类型，`isComponentType` 通过查键判断类型是否已注册。

看 `slider` 这一项，我们能找到它接受的字段 `fields`，还有两个函数。解析器调用 `parse`，由 `sliderOf` 把输入整理成渲染所需的数据。校验器按 `fields` 检查有没有多写的字段，再调用 `lint`，由 `lintSlider` 给出滑块特有的诊断。这样，已有组件可以保留各自的容错处理，也能指出原始输入哪里写错了。

如果你在注册表里找 `date`，会发现表里只展开了 `schemaLeaves`，没有逐项列出日期等控件。像 `date` 这样不包含子组件、严格按字段定义接收输入的叶子组件，只需用 Zod 的 `z.strictObject` 描述输入。`src/protocol/definitions.ts` 把这些描述转换成带有 `fields`、`parse` 和 `lint` 的注册项。

如果你把 `date` 放进 `row`，校验器会先读到 `row` 注册项上的 `container` 标记。`src/post-check/walk.ts` 里的 `lintContainer` 负责检查布局并递归检查子组件。走到 `date` 时，校验器再查同一张表。

## 构建与测试

`pnpm run build` 做四件事：Vite 把浏览器端打成 `dist/client/client.js`（CJS，DSH 的模块加载器要这个格式）；`build-engines.mjs` 把 mermaid 和 katex 各打成一个独立的 ES 模块；`copy-assets.mjs` 把 draw.io 查看器、它的许可证、`document/agents/` 复制进 `dist/`；`tsc` 把宿主端和被共享的协议层编译成 `dist/dsh-bindings/`、`dist/protocol/`、`dist/post-check/`。

三份 `tsconfig` 对应三种环境：`config/tsconfig.shared.json` 不带任何 lib，守协议层的纯净；`tsconfig.json` 带 DOM，给浏览器端；`tsconfig.host.json` 带 Node，给宿主端。

测试按环境分四层：

| 在哪跑                         | 测什么                                              | 入口                   |
| ------------------------------ | --------------------------------------------------- | ---------------------- |
| Node，直接 import 编译产物     | 协议解析、校验器、公式、围栏扫描、设置 store        | `test/pure/`           |
| Node，`renderToStaticMarkup`   | 每个组件渲染出来的 HTML 对不对                      | `test/view/`           |
| Node，起真的 HTTP 服务         | 设置接口、自动修正的计数与隔离、真实 DSH 的会话投影 | `test/host-*.test.mjs` |
| Node，加载打包后的 `client.js` | 能注册、能渲染、流式期间不泄露卡片                  | `test/smoke.mjs`       |
| 无头 Chromium                  | 设置胶囊的点击行为；组件截图                        | `test/browser/`        |

`test/host-post-check.test.mjs` 有一条会从 `DSH_INSTALL_DIR` 加载真实的 Cordis 和会话实现，建一个内存会话，连提三条错误回复，断言只发出两次修正通知。没设那个环境变量就跳过。

## 几个有意的取舍

**校验器为什么不在浏览器单侧做**。可以。但宿主那侧的通知需要知道哪条消息的哪张围栏错了，这个信息只有宿主的会话日志里有。两侧跑同一份代码比让一侧算完再传给另一侧简单。

**为什么围栏编号按出现顺序数**。模型收到“第 2 张”要去数自己的输出，按出现顺序数它数得出来，按字节偏移它数不出来。

**为什么修正消息原样留在历史里**。DSH 的会话日志是只追加的，插件不改已提交的消息。修正版的围栏只在渲染时被配对到原位置显示，日志里原消息和修正消息都在。翻历史时配对逻辑照样跑，所以看到的结果一致。

**为什么卡片存储用 `sessionStorage` 不用 `localStorage`**。填的是表单和勾选，关掉标签页就该没了。用 `localStorage` 会在下次开会话时冒出一堆旧值，而且用户没法从聊天界面清掉它。
