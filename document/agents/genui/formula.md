# 实时计算

用户想调一调参数、看结果怎么变时，你可以把输入、计算和图放在同一个 `genui` 围栏里。只想排版数学公式时用 `math`，它不计算数值。

## 试算不同人数的费用

下面假设场地费为 100 元，每人材料费为 20 元。用户改人数时，合计跟着变。改材料单价时，合计和曲线都会变。

```genui
{
  "state": { "people": 5, "price": 20, "venue": 100 },
  "computed": { "total": "venue + materials", "materials": "people * price" },
  "components": [
    { "type": "slider", "label": "人数", "stateKey": "people", "min": 1, "max": 10 },
    { "type": "number", "label": "材料单价（元）", "stateKey": "price", "min": 0, "step": 1 },
    { "type": "stat", "label": "示例：{{people}} 人合计", "value": "{{total}} 元" },
    { "type": "chart", "kind": "line", "title": "示例：不同人数的总费用", "unit": "元",
      "labels": ["1","2","3","4","5","6","7","8","9","10"],
      "series": [{ "name": "总费用", "formula": "venue + x * price" }] }
  ]
}
```

你可以先写 `total` 再定义 `materials`。每个名字都要有来源，计算项不能直接或间接引用自己。公式里直接写变量名，只有在[支持插值的文字][controls]中才写 `{{total}}`，别写 `{{people * price}}`。

## 公式速查

| 位置 | 写法和限制 |
| --- | --- |
| 根对象的 `computed` | 最多 24 个「结果名 → 公式字符串」。结果名不能与 `state` 或控件的 `stateKey` 重名，也不能用 `pi`、`__proto__`、`prototype`、`constructor` |
| 变量名 | 1–64 个字符，以英文字母或下划线开头，后面可再用数字。给公式用的 `stateKey` 不要带点或连字符 |
| 输入 | 可读同一卡片的 `state`、控件值、其他计算结果。布尔值按 1 或 0 算，也能读十进制数字字符串 |
| 每条公式 | 1–256 个字符，最多 96 个词法单元（数字、变量、运算符等）。支持括号、常数 `pi`、`+ - * / % ^`，`^` 表示乘方 |
| 单参数函数 | `abs`、`ceil`、`floor`、`round`、`sqrt`、`exp`、`log`（自然对数）、`log10`、`sin`、`cos`、`tan`（角度用弧度） |
| 双参数函数 | `min(a,b)`、`max(a,b)`、`pow(a,b)` |
| [图表][chart]的 `series[].formula` | 限 `line`、`bar`、`scatter`，同一系列不能再写 `values`。逐个标签求值，`x` 是当前标签的数值，`i` 是从 0 开始的下标。文字标签用 `i`，散点图始终需要数字标签 |

你不能在公式里执行 JavaScript、访问对象属性或赋值。请检查用户能选到的范围，例如分母能否变成零。公式读到非数字文本或结果不是有限数时，卡片会提示原因，出错的计算项显示为「—」，图表公式出错时不绘图。

回到[索引][index]。

[controls]: components-controls.md
[chart]: components-chart.md
[index]: ../README.md
