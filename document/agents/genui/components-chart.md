# 图表

你要画图，用 `type: "chart"`，在 `kind` 里选图形。用户点「查看表格」就能核对各系列的值、勾选行列或导出 CSV，不用再写一张相同的 [table][table]。下文的数字是示例，回答实际问题时请用有来源的数据。

## 数据怎么写

你要按顺序给出 `labels`（1–60 个标签）和 `series`（1–5 个系列）。每个系列写 `name` 和 `values`，后者是与标签一一对应的有限数字数组。把单位写在 `unit` 里，不要在数字后面加单位。

```genui
{
  "components": [
    { "type": "chart", "kind": "bar", "title": "各方案耗时示例", "unit": "秒", "values": true,
      "labels": ["甲", "乙"], "series": [{ "name": "耗时", "values": [3, 5] }] },
    { "type": "chart", "kind": "pie", "title": "任务占比示例", "donut": true,
      "labels": ["已完成", "待办"], "series": [{ "name": "任务数", "values": [3, 7] }] }
  ]
}
```

你可以在 `line`、`bar`、`scatter` 的某个系列里用 `formula` 替代 `values`，控件变化后会重新计算。不要在图表字段里写 `{{key}}`。公式用 `x` 读取数字标签，用 `i` 读取从 0 开始的下标，[实时计算][formula]里有完整的调参例子。

```genui
{
  "state": { "rate": 2 },
  "components": [
    { "type": "slider", "label": "斜率", "stateKey": "rate", "min": 1, "max": 5 },
    { "type": "chart", "kind": "line", "title": "直线示例", "labels": ["0", "1", "2", "3"],
      "series": [{ "name": "y", "formula": "rate * x" }] }
  ]
}
```

## 相关性和分布

你要保留横坐标之间的实际间距，用 `scatter`。要看两个方向的数值变化，用 `heatmap`，把列名写在 `labels`，每个系列占一行。

```genui
{
  "components": [
    { "type": "chart", "kind": "scatter", "title": "示例：并发数与延迟", "unit": "ms",
      "labels": ["1", "2", "8"], "series": [{ "name": "延迟", "values": [12, 15, 40] }] },
    { "type": "chart", "kind": "heatmap", "title": "示例：各时段请求数",
      "labels": ["上午", "下午"], "series": [{ "name": "周一", "values": [10, 16] }, { "name": "周二", "values": [17, 8] }] }
  ]
}
```

直方图和箱线图都不能直接接收原始样本。你要先统计每个区间的频数，或者算出各组的五个统计量。箱线图每个标签代表一组，五个系列的顺序固定。

```genui
{
  "components": [
    { "type": "chart", "kind": "histogram", "title": "示例：延迟分布（毫秒）",
      "labels": ["[0,10)", "[10,20)", "[20,30)"], "series": [{ "name": "次数", "values": [3, 12, 5] }] },
    { "type": "chart", "kind": "box", "title": "示例：两组耗时", "unit": "秒", "labels": ["甲", "乙"],
      "series": [
        { "name": "最小值", "values": [1, 2] }, { "name": "下四分位数", "values": [2, 4] },
        { "name": "中位数", "values": [3, 5] }, { "name": "上四分位数", "values": [5, 7] },
        { "name": "最大值", "values": [8, 9] }
      ] }
  ]
}
```

你用雷达图比较多个维度时，先把分数换到同一量表，别把秒数和百分比直接画在一起。

```genui
{
  "components": [{ "type": "chart", "kind": "radar", "title": "示例：自评（满分 10 分）",
    "labels": ["阅读", "听力", "口语"], "series": [{ "name": "本周", "values": [8, 7, 6] }] }]
}
```

## 速查

| kind | 标签和系列要求 |
| --- | --- |
| line（默认）、bar | 标签等距排列。组件上的 `values: true` 给折线末端标值，或给单系列且标签不超过 14 个的柱状图标值 |
| pie | 一个非负份额系列，`donut: true` 画成环形并显示合计 |
| scatter | 横坐标写在 `labels`，每个都要能转成有限数字，纵坐标按标签顺序填写或计算 |
| heatmap | 每个系列一行，每个标签一列 |
| histogram | 只用一个系列，频数是非负安全整数。区间递增、连续且等宽，可写 `0-10` 或 `[0,10)` |
| box | 恰好 5 个系列，每列按最小值 ≤ 下四分位数 ≤ 中位数 ≤ 上四分位数 ≤ 最大值排列 |
| radar | 3–12 个维度，数值非负 |

`title` 和 `unit` 都可省略。你要检查每个系列的数据长度。`line`、`bar`、`pie` 遇到非数字会按 0 画，长度不一致时只画最短的那一段。其余图形遇到非数字或长度不一致会报错。

回到[索引][index]。

[table]: components-display.md
[formula]: formula.md
[index]: ../README.md
