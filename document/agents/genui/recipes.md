# 场景搭配

单个组件解决的是“这一块用什么画”，真实回复里更常见的是“这一屏按什么顺序铺”。这篇按场景给出几组搭配。每组的数字和内容都是演示格式用的，换成你手里的真实值。

三条共同的做法：

- 先概览后细节。最上面放一句结论或一组关键数字，表格和清单往下放。
- 同一份信息不重复。表格里已经有的数字，不要再写进正文和图表三处。
- 一张卡片超过五个组件就用 `divider` 分节，或者拆成两张卡片。

组件字段见各自的文档，入口在[索引](../README.md)。

## 诊断排查

顺序是问题、上下文、经过。`callout` 的 tone 用 error 或 warning 把现象说清，`kv` 放复现需要的短信息，`timeline` 还原“从哪一步开始不对”。

```genui
{
  "components": [
    { "type": "callout", "tone": "error", "title": "构建在链接阶段断了", "text": "依赖包 @acme/math 找不到导出的 dot 函数。" },
    { "type": "kv", "title": "复现需要的信息", "items": [
      { "key": "命令", "value": "pnpm build" },
      { "key": "版本", "value": "@acme/math 0.3.1" },
      { "key": "报错位置", "value": "src/geom/vector.ts:42" }
    ] },
    { "type": "timeline", "items": [
      { "title": "升级依赖到 0.3.1", "time": "09:12", "tone": "done" },
      { "title": "构建开始失败", "time": "09:20", "tone": "error", "description": "同一份代码在 0.2.9 下是通的" }
    ] }
  ]
}
```

## 方案选型

先用三个以内的 `stat` 把决策相关的数字摆出来，再用 `table` 展开维度，状态列写成带 tone 的单元格，最后用 `callout` 给出倾向和理由。给了建议就要说清在什么条件下成立。

```genui
{
  "components": [
    { "type": "stat", "label": "方案甲 首屏", "value": "1.2s", "tone": "up", "delta": "快 0.4s" },
    { "type": "stat", "label": "方案乙 首屏", "value": "1.6s", "tone": "down" },
    { "type": "stat", "label": "改造量", "value": "2 天", "note": "方案甲多出的部分" },
    { "type": "table", "columns": ["维度", "方案甲", "方案乙"], "rows": [
      ["首屏", "1.2s", "1.6s"],
      ["改动范围", "3 个文件", "1 个文件"],
      ["风险", { "text": "较高", "tone": "warning" }, { "text": "低", "tone": "success" }]
    ] },
    { "type": "callout", "tone": "info", "text": "赶发布时间选乙，能接受两天改造就选甲。" }
  ]
}
```

## 两个方案的实测对比

用户问“这两个方案哪个快”，你手里有两条实测数字。回复分三层：先用一句话给结论，再贴一张对比表，最后补一句条件说明。表格之外不要再把同样的数字复述一遍。

你说的结论，比如“方案乙快三成，但幅度随负载会缩小”。卡片部分：

```genui
{
  "components": [
    {
      "type": "table",
      "title": "两个方案的实测耗时",
      "columns": ["方案", "冷启动", "稳态"],
      "rows": [
        ["甲", "820 ms", "240 ms"],
        ["乙", "610 ms", "165 ms"]
      ]
    },
    {
      "type": "callout",
      "tone": "info",
      "text": "数字来自本机两次压测，换成生产硬件要重测。"
    }
  ]
}
```

这类只有两个类别、三列数字的对比，表格比柱状图好读，不要再画一遍图。

## 小计划与大计划

用 `plan`。规模的判断和字段的写法在[进度与状态](components-status.md)的 plan 一节。

## 进度总览

`progress` 说整体走到哪，`steps` 说阶段，`table` 说每一批的状态。三个层次从粗到细，不要每个层次都重复同一个百分比。

```genui
{
  "components": [
    { "type": "progress", "label": "整体进度", "value": 2, "max": 8, "tone": "info", "note": "下一批是执行器最小闭环" },
    { "type": "steps", "items": [
      { "label": "设计", "state": "done" },
      { "label": "实现", "state": "current", "note": "批 3" },
      { "label": "联调", "state": "todo" },
      { "label": "验收", "state": "todo" }
    ] },
    { "type": "table", "columns": ["批次", "内容", "状态"], "rows": [
      ["批 1", "机器内核", { "text": "已收工", "tone": "success" }],
      ["批 2", "x86_64 解码器", { "text": "已收工", "tone": "success" }],
      ["批 3", "执行器最小闭环", { "text": "进行中", "tone": "info" }]
    ] }
  ]
}
```

## 审查与测试报告

`stat` 放汇总数字，`list` 逐条列结果，通过的用 done、失败的用 error、需要人决定的用 warning。

```genui
{
  "components": [
    { "type": "stat", "label": "用例", "value": "45" },
    { "type": "stat", "label": "通过", "value": "45", "tone": "up" },
    { "type": "list", "title": "检查项", "items": [
      { "text": "类型检查", "state": "done", "note": "0 个错误" },
      { "text": "单测", "state": "done", "note": "45 条通过" },
      { "text": "构建产物", "state": "warning", "note": "体积涨了 5.5 kB" }
    ] },
    { "type": "callout", "tone": "warning", "text": "构建产物体积需要看一眼，其余没有问题。" }
  ]
}
```

## 长卡片分节

一张卡片里堆了概览、明细、建议三段时，用 `divider` 隔开，比让用户自己找边界省事。分节标题写短，五个字以内够用。

```genui
{
  "components": [
    { "type": "stat", "label": "改动文件", "value": "6" },
    { "type": "stat", "label": "净增行数", "value": "+412" },
    { "type": "divider", "label": "明细" },
    { "type": "table", "columns": ["文件", "改动"], "rows": [["schema.ts", "+180"], ["GenUiCard.tsx", "+232"]] },
    { "type": "divider", "label": "下一步" },
    { "type": "callout", "tone": "info", "text": "重挂插件后硬刷新，卡片样式才会更新。" }
  ]
}
```

回到[索引](../README.md)。
