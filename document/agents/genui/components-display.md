# 展示组件

你要展示指标、表格、时间线或一段文字时，读这篇。需要直接画图，见[图表](components-chart.md)。要排计划或汇报进度，见[进度与状态](components-status.md)。代码和终端记录见[技术内容组件](components-technical.md)。

## stat

指标卡，放一两个关键数字。`label` 与 `value` 至少一个非空。`tone` 取 up、down、neutral、warning。`spark` 是一串数字，至少两个，会在数值右边画一条迷你趋势线，只用来看形状，不带坐标轴。相邻的 stat 会排在同一行。

```genui
{
  "components": [
    { "type": "stat", "label": "已实现", "value": "1", "note": "M0" },
    { "type": "stat", "label": "未开工", "value": "5", "note": "M1–M5" }
  ]
}
```

带趋势线的写法：

```genui
{
  "components": [
    { "type": "stat", "label": "近七次构建", "value": "42s", "tone": "up", "delta": "-6s", "spark": [62, 58, 51, 55, 47, 44, 42] }
  ]
}
```

## table

可排序、可筛选的数据表。`columns` 每列是字符串，或 `{ "label": "部件", "align": "right", "width": "28%", "mono": true }`，最多 12 列。`rows` 是二维数组，最多 200 行，每行超出列数的单元格被丢弃，不足的补空。`sortable` 默认 true，`search` 默认 false。

你可以把单元格写成字符串，或 `{ "text": "…", "tone": "success", "code": true, "href": "https://…", "align": "right" }`。`tone` 给文字加状态颜色，`code` 用等宽字体，`href` 是可点链接。排序和筛选按替换 `{{key}}` 后的文字，纯数字列按数值排序。

你给单元格加 `href` 时，只能用以 `https://`、`http://`、`mailto:`、`/` 或 `#` 开头的地址。其他前缀会导致自动校验失败，整张卡片都不会显示。

用户可以勾选行和列。没选行时使用全部可见行，没选列时使用所有列。复制数据、导出 CSV 和追问都按当前筛选、排序后的选区处理。用户点「追问」后，可以预览问题和选中数据，点「确认发送」才会发给你。合计超过 4000 字符时，需要缩小选区或缩短问题。

你想让用户点「转为图表」切换柱状图和折线图，就把单位放在列名里。选区限 1–60 行，需有 1–5 列完整数字。第一列非纯数字列用作横轴标签，没有这类列就用原表行号。表格自带这些操作，不要加额外字段或自定义按钮动作。

```genui
{
  "components": [
    {
      "type": "table",
      "title": "批次耗时示例",
      "search": true,
      "columns": ["批次", "耗时（秒）", "状态"],
      "rows": [
        ["批 1", "8", { "text": "已完成", "tone": "success" }],
        ["批 2", "12", { "text": "失败", "tone": "error" }],
        ["批 3", "10", "已完成"]
      ]
    }
  ]
}
```

## timeline

纵向时间线，适合还原“从哪一步开始不对”。`items` 每项含 title（必填）、time、description、tone。tone 取 done、error、warning、idle。最多 60 项。步骤多于 6 个时用它代替 steps，更好读。

```genui
{
  "components": [
    {
      "type": "timeline",
      "items": [
        { "title": "升级依赖到 0.3.1", "time": "09:12", "tone": "done" },
        { "title": "构建开始失败", "time": "09:20", "tone": "error", "description": "同一份代码在 0.2.9 下是通的" }
      ]
    }
  ]
}
```

## callout

提示块。`text` 必填，tone 取 info、success、warning、error，`title` 可省略。用它给出倾向、理由或者一句条件说明。

```genui
{ "components": [ { "type": "callout", "tone": "info", "text": "数字来自本机两次压测，换成生产硬件要重测。" } ] }
```

## markdown

卡片内的正文块，走宿主 Markdown 渲染：支持段落、加粗、行内代码、链接、列表、引用，标题只到 h3，不开原始 HTML。`text` 必填，最多 8000 字符。`variant` 写 `compact` 用小一号字，适合卡片内的说明文字。

## quote

引用块。`text` 必填，`source` 是出处署名，`href` 可点（走链接白名单，只允许 http(s)、mailto 和站内地址）。

## divider

一条分隔线，用来把长卡片切成几节。带 `label` 时线中间嵌一个小标题，五个字以内够用。

## 速查

| type     | 字段                                            | 必填           | 上限               |
| -------- | ----------------------------------------------- | -------------- | ------------------ |
| stat     | label、value、delta、tone、note、spark          | label 或 value | spark 最多 60 个点 |
| table    | title、caption、columns、rows、sortable、search | columns、rows  | 12 列，200 行      |
| timeline | items                                           | items[].title  | 60 项              |
| callout  | tone、title、text                               | text           | text 8000 字符     |
| markdown | text、variant                                   | text           | 8000 字符          |
| quote    | text、source、href                              | text           |                    |
| divider  | label                                           |                |                    |

回到[索引](../README.md)。
