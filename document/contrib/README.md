# 贡献代码

这个仓库是 DSH 的一个 bundle（插件包），名字叫 `dsh-genui`。安装方法见仓库根目录的 [AGENTS.md](../../AGENTS.md)。

想先弄明白它是怎么运转的，一条回复怎么变成卡片、写错了谁拦、怎么通知模型，读 [ARCH.md](ARCH.md)。下面这份是改代码时要查的东西。

## 目录

| 要改什么 | 去哪里 |
|---|---|
| 某个组件长什么样 | `src/components/`，纯 React，按功能分目录 |
| 组件注册、字段和解析 | `src/protocol/schema.ts` 的 `componentRegistry`，上限和枚举见同目录的 `limits.ts` 和 `enums.ts` |
| 组件校验和错误诊断 | 从注册项的 `lint` 查叶子组件的规则，布局递归见 `src/post-check/walk.ts` |
| 和 DSH 打交道的地方 | `src/dsh-bindings/`，分 `client`、`host`、`settings` |
| 通用 React 行为 | `src/hooks/` |
| 公共样式 | `src/styles/` |
| 运行参数 | `src/config/` |
| 给模型看的文档 | `document/agents/` |
| 组件截图 | `document/assets/components/` |
| 第三方文件 | `src/third_party/`，原样使用，不 lint 不格式化 |

`document/agents/` 和 `document/assets/components/` 在 `package.json` 的 `files` 里，会跟着包一起装进 DSH。改它们等于改发布内容，不是改注释。

## 依赖方向

ESLint 强制四条边界，写反了直接报错：

- `components`、`hooks`、`styles` 不能引 `dsh-bindings`、`post-check`，也不能引任何 `@deepseek-ai/` 包或 Node 模块。要给组件传宿主的能力，用回调或者 `HostUiProvider` 注入。
- `protocol`、`config`、`post-check` 只能引相对路径和 `zod`，不能引 React、Node、DSH。
- `dsh-bindings/host` 不能引浏览器端的东西。
- `src/third_party/` 不参与 lint 和格式化。

## 新增一种组件

你可以从 `src/protocol/schema.ts` 导出的 `componentRegistry` 查到所有组件类型。新增不包含子组件的叶子组件时，如果输入必须严格符合字段定义，可以参照日期控件 `date`。它在 `src/protocol/forms.ts` 的 `formSchemas` 里。新增这类严格校验的叶子组件时，你可以按用途从 `src/protocol/` 下的定义表中选一张：

| 组件用途 | 文件 | 定义表 |
|---|---|---|
| 表单 | `forms.ts` | `formSchemas` |
| 学习 | `learning.ts` | `learningSchemas` |
| 媒体 | `media.ts` | `mediaSchemas` |
| 地图和示意图 | `spatial.ts` | `spatialSchemas` |

1. 在选好的表里用 `z.strictObject` 定义输入。键名要和 `type` 的值一致，例如 `date` 对应 `type: z.literal('date')`。`src/protocol/definitions.ts` 会从定义生成注册项，提供字段列表 `fields`、解析函数 `parse` 和校验函数 `lint`，你不用再手动登记类型。
2. 在 `src/components/` 对应目录实现渲染，确认 `src/components/card/CardBody.tsx` 能把新类型分发给相应的 React 组件。
3. 在 `test/pure/` 补解析和校验用例，检查合法输入能解析、写错字段时能定位错误。在 `test/view/` 补渲染用例。从仓库根目录运行 `pnpm test`，确认新用例和已有用例都通过。
4. 在 `document/agents/` 补上字段说明和用例，按下文的截图步骤生成浅色和深色截图，更新 `document/assets/components/COMPONENTS_ASSET.md`。

如果你改的是已有的容错组件，请沿注册项找到它自己的 `parse` 和 `lint`，同时检查输入怎么转换、错误怎么报告。布局容器的注册项带有 `container` 标记，子组件的递归校验由 `src/post-check/walk.ts` 的 `lintContainer` 负责。

## 改完之后怎么生效

本地目录安装是链接，不是复制。改完源码重新 `pnpm run build`，然后对插件那一行调 `set_plugin`（`enabled: true`），DSH 会重新组合 profile，不用重启。浏览器端的 `client.js` 变了会通过 HMR 推到已经打开的页面，宿主端变了要重新组合才生效。`install_bundle` 对已安装的包只会返回 `already-installed`，不会重新加载。

## 提交之前

```bash
pnpm run check
```

它按顺序跑格式检查、ESLint、三套 TypeScript 类型检查、构建、全部测试和冒烟，任何一步失败就停。

想单独跑某一类，`test/` 下按目录分：

| 命令 | 测什么 |
|---|---|
| `pnpm test` | `test/pure/` 是纯函数，协议、校验器、公式。`test/view/` 是组件渲染成 HTML 的断言 |
| `pnpm run test:host` | 宿主端：设置存储、接口、自动修正的重试上限，有一条用真实 DSH 做集成 |
| `node test/smoke.mjs` | 加载打包后的 `client.js`，确认能注册、能渲染 |
| `pnpm run harness` | 重建浏览器测试页 |

`test/host-post-check.test.mjs` 里那条真实 DSH 集成依赖 `DSH_INSTALL_DIR`，没设就跳过。

改了组件字段或者样式还要重新截图，浅色深色各一张：

```bash
pnpm run build
node test/browser/gallery.mjs
```

要先构建，截图页从 `dist/assets/` 加载三个渲染引擎。只截某几个就在后面加名字，比如 `node test/browser/gallery.mjs plan tree`。哪个样本渲染出错脚本会直接报错停下，不会把错误卡片留下来。

## 改文档

`document/agents/` 是 `genui` skill 的内容，构建时复制到 `dist/agents/`。它的索引是 `README.md`，各篇之间的相对链接在 `test/host-settings.test.mjs` 里有测试守着，断了会失败。字段和上限以 `src/protocol/` 和 `src/post-check/` 为准，改了组件记得同步。
