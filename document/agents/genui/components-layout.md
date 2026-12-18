# 布局容器

这篇讲把组件并排、分栏、分节、分页、折叠的五个容器。你嫌卡片一列到底太长，或者想让两个指标并排时读它。

没有容器，所有组件只能从上到下排成一列。容器让卡片有了结构。

## row

横向排列。`gap` 取 s、m、l。`align` 取 start、center、end、stretch。`wrap` 默认 true，窄屏自动换行。

一个 row 里放两个 stat 是最常见的并排：

```genui
{
  "components": [
    {
      "type": "row",
      "gap": "m",
      "components": [
        { "type": "stat", "label": "已实现", "value": "1", "note": "M0" },
        { "type": "stat", "label": "未开工", "value": "5", "note": "M1–M5" }
      ]
    }
  ]
}
```

## grid

网格分栏。`columns` 取 2–4，默认 2。窄屏退化成单列。

## section

带标题的分节。`title` 必填，`description` 可选一句说明。

```genui
{
  "components": [
    {
      "type": "section",
      "title": "读代码",
      "description": "先看边界检查，再看解析",
      "components": [
        { "type": "code", "language": "c", "filename": "reader.c", "lines": ["if (offset + length > size) {", "  return -1;", "}"], "highlight": [1] }
      ]
    }
  ]
}
```

## tabs

选项卡。`items` 每项含 `label` 和 `components`，至少两页，最多 12 页。`defaultTab` 是起始页下标，越界会夹回范围内。切换状态只在卡片本地，键盘左右可切换。

## accordion

折叠面板。`items` 每项含 `label`、`open`（初始是否展开）、`components`，最多 12 项。`multiple` 默认 true 各自独立，写 false 时一次只能开一个。

## 子组件怎么放

容器统一用 `components` 数组装子组件，tabs 和 accordion 的子组件写在 items 每项的 `components` 里。任何展示组件都能放进去，控件和 button 也可以，但放在外面更清楚。

嵌套最多 3 层（根算第 0 层）。超过的容器自动拍平，内容按顺序排列，卡片底部会提示。

## 速查

| type      | 字段                           | 必填                              | 上限                  |
| --------- | ------------------------------ | --------------------------------- | --------------------- |
| row       | gap、align、wrap、components   | components                        |                       |
| grid      | columns、gap、components       | components                        | 2–4 列                |
| section   | title、description、components | title、components                 |                       |
| tabs      | items、defaultTab              | items[].label、items[].components | 至少 2 页，最多 12 页 |
| accordion | items、multiple                | items[].label、items[].components | 12 项                 |

回到[索引](../README.md)。
