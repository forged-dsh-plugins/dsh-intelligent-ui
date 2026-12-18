# 技术内容组件

这篇讲把代码、命令输出、层级结构、字节布局这类技术内容放进卡片的组件。你要在卡片里展示源码、终端记录、改动前后对比、设备树、内存图、分层流程图、图片、公式或者一段可交互的 HTML 时读它。

## code

源码块。`lines` 是字符串数组，每行一个元素，不要塞转义的整段文本。最多 300 行，超出截断并提示。

- `language` 是语言名。`filename` 显示在标题栏。
- `highlight` 是 1 起始的行号数组，最多 20 行，渲染成浅色底。
- `annotations` 是 `{ "line": 2, "text": "先验边界，再读" }` 数组，最多 10 条，列在代码块下方。
- `wrap` 默认 false，长行横向滚动。
- 复制按钮复制原始代码，不带行号。

```genui
{
  "components": [
    {
      "type": "code",
      "language": "c",
      "filename": "reader.c",
      "lines": ["if (offset + length > size) {", "  return -1;", "}"],
      "highlight": [1],
      "annotations": [{ "line": 1, "text": "先验边界，再读" }]
    }
  ]
}
```

## terminal

终端记录。`lines` 每项 `{ "kind": "cmd", "text": "…" }`，kind 取 cmd（带 prompt 前缀）、out、err（错误色）、note（弱化），最多 300 行。`prompt` 默认 `$`。不解析 ANSI 转义，要颜色就拆不同 kind。复制得到纯文本，不带 prompt。

```genui
{
  "components": [
    { "type": "terminal", "title": "构建", "lines": [
      { "kind": "cmd", "text": "pnpm build" },
      { "kind": "out", "text": "built in 863ms" },
      { "kind": "err", "text": "warning: bundle over 500kB" }
    ] }
  ]
}
```

## diff

改前改后。渲染器不算 diff，改哪几行由你给出，配色与文件卡一致。

- `hunks` 每项含 `header`（标准 `@@ -1,3 +1,3 @@`，用来算行号）和 `lines`。最多 20 个 hunk、300 行。
- `lines` 每项 `{ "kind": "add", "text": "…" }`，kind 取 add、del、ctx。
- 复制得到 unified patch。

```genui
{
  "components": [
    {
      "type": "diff",
      "filename": "config.ts",
      "hunks": [
        {
          "header": "@@ -1,3 +1,3 @@",
          "lines": [
            { "kind": "ctx", "text": "const a = 1" },
            { "kind": "del", "text": "const b = 2" },
            { "kind": "add", "text": "const b = 3" }
          ]
        }
      ]
    }
  ]
}
```

## tree

层级树，适合设备树、文件树、依赖树。`nodes` 递归，每项含 `label`（必填）、`note`、`state`（done、current、next、todo、error、info）、`badge`、`href`、`open`、`children`。最多 200 个节点、20 层。`defaultOpenDepth` 默认 2。节点名默认等宽字体，`mono: false` 换正文字体。行可以用键盘折叠和上下移动。

## range-map

你画字节布局、内存图时，`total` 要大于 0。`segments` 每项含 `offset`（从 0 起）、`length`（大于 0）、`label`、`tone`（info、success、warning、error、neutral）、`note`，最多 100 段。段之间允许空隙，重叠会导致校验失败。`unit` 默认 byte，写 byte 时 1024 以上自动折算 KiB 显示。

```genui
{
  "components": [
    {
      "type": "range-map",
      "title": "固件分区",
      "total": 4096,
      "segments": [
        { "offset": 0, "length": 256, "label": "boot", "tone": "warning" },
        { "offset": 512, "length": 2048, "label": "app", "tone": "info" },
        { "offset": 3072, "length": 1024, "label": "fs", "tone": "success" }
      ]
    }
  ]
}
```

## diagram

把 Mermaid 图装进卡片。`format` 写 `mermaid`，`source` 是 Mermaid 源码。复用与 mermaid 围栏相同的引擎和主题，语法错误保留源码。一张卡片最多 3 个 diagram。图是独立围栏时不要用它，直接写 mermaid 围栏更好，见 [mermaid 围栏](../mermaid/fence.md)。

## flow

分层流程图，节点带状态，适合流水线、构建阶段这类按层推进的关系。

- `layers` 是二维数组：每层 1–12 个节点，最多 8 层、60 节点。
- 节点含 `id`（全图唯一，必填）、`label`、`note`、`state`（同 tree）、`badge`。
- `edges` 每项 `{ "from": "m0", "to": "m1", "label": "可选", "kind": "dashed" }`，用 id 引用，最多 120 条。
- `direction` 取 LR（默认，从左到右）或 TB。

你不用写坐标，卡片会自动排列节点。重复 id 或引用不存在的节点会导致校验失败。空层会触发警告，卡片只能显示节点数据，不能画图。节点要带状态时优先用 `flow`。

```genui
{
  "components": [
    {
      "type": "flow",
      "title": "发布流水线",
      "direction": "LR",
      "layers": [
        [ { "id": "lint", "label": "lint", "state": "done" }, { "id": "test", "label": "test", "state": "done" } ],
        [ { "id": "build", "label": "build", "state": "current" } ],
        [ { "id": "ship", "label": "ship", "state": "todo" } ]
      ],
      "edges": [
        { "from": "lint", "to": "build" },
        { "from": "test", "to": "build" },
        { "from": "build", "to": "ship", "kind": "dashed" }
      ]
    }
  ]
}
```

## image

你可以在 `src` 中写 http(s) 地址或站内路径（`/` 或 `./` 开头），不能写 `data:`。浏览器会按需加载单张图片，用户点击可以打开原图。`width` 可写 `60%` 或 `300px`。`alt` 是替代文字，`caption` 是图注。要等用户点击确认来源后再加载，改用[图集](components-media.md)。

## math

你要排版公式，在 `tex` 里写 LaTeX。`display` 默认 true，独占一行居中，写 false 则在行内显示。首次使用时卡片加载 KaTeX，加载失败时显示原始文本。要让公式根据输入算出数值，见[实时计算](formula.md)。

## preview

沙箱设计预览。`source` 是完整的 HTML（内联 style 或 `<style>` 标签），最多 8000 字符。

你写的 HTML 在沙箱 iframe 中显示。`interactive` 默认 true，允许脚本在框内运行，不能直接读写聊天页面。设为 false 可以禁用脚本，但图片等外部资源仍可能发起网络请求。不要把敏感信息放进预览。`height` 是预览框高度，单位为像素，默认 240，范围 80–800，超出范围时取最近的边界值。

要展示代码本身用 `code`，要活预览才用它。

## 速查

| type      | 字段                                                                       | 必填            | 上限                                     |
| --------- | -------------------------------------------------------------------------- | --------------- | ---------------------------------------- |
| code      | language、filename、lines、highlight、annotations、wrap、copy、lineNumbers | lines           | 300 行，20 行高亮，10 条注解             |
| terminal  | title、prompt、copy、lines                                                 | lines           | 300 行                                   |
| diff      | filename、language、copy、hunks                                            | hunks           | 20 个 hunk，300 行                       |
| tree      | title、nodes、defaultOpenDepth、mono、compact                              | nodes[].label   | 200 节点，20 层                          |
| range-map | title、total、unit、segments                                               | total、segments | 100 段                                   |
| diagram   | format、title、source                                                      | format、source  | 每卡 3 个                                |
| flow      | title、direction、layers、edges                                            | layers          | 8 层，每层 12 节点，共 60 节点，120 条边 |
| image     | src、alt、caption、width                                                   | src             |                                          |
| math      | tex、display                                                               | tex             |                                          |
| preview   | title、source、height、interactive                                         | source          | 8000 字符，高度 80–800                   |

回到[索引](../README.md)。
