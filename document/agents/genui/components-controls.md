# 控件与按钮

你要让用户选参数、填内容，或者把选择带回对话时，读这篇。想随输入变化计算合计或重画曲线，见[实时计算](formula.md)。

## 控件做什么

控件只读写同一张卡片的 `state`。用户输入时，卡片在浏览器里更新文字和计算结果，不会自动发送消息。要把选择带回对话，你可以加一个 `send` 按钮。

你可以在根对象的 `state` 里指定初始值。用户可以手动开启「在此标签页保存」，刷新后恢复控件值，条件见[围栏与卡片结构](fence-and-card.md)。不要用表单收集密码或密钥。

## 文本、单选、滑块与勾选

| type     | 字段                            | 初始值                                                                                   |
| -------- | ------------------------------- | ---------------------------------------------------------------------------------------- |
| select   | label、stateKey、options        | `options[0].value`                                                                       |
| radio    | label、stateKey、options        | `options[0].value`                                                                       |
| slider   | label、stateKey、min、max、step | `min`。`max` 必须大于 `min`，否则校验失败，整张卡片不显示。缺省 min 0、max 100、step 1。 |
| checkbox | label、stateKey、defaultChecked | `defaultChecked`，缺省 false                                                             |
| input    | label、stateKey、placeholder    | 空字符串                                                                                 |

- `stateKey` 必填，同一卡片内用它把控件和文字连起来。`state` 里已经写了同名键，就用 `state` 里的值作为初始值。
- `options` 每项含 `value` 与 `label`，最多 50 项。`value` 不能为空，`label` 缺省时取 `value`。
- select 和 radio 的区别只在样式：选项少用 radio 一眼看完，选项多用 select 省地方。

## 日期、时间、颜色、数字与多选

这组控件都要求你填写 `label`（去掉首尾空白后 1–120 字符）和 `stateKey`（1–64 个英文字母、数字、下划线、点或连字符，不能是 `__proto__`）。不要给这些控件另加 `value` 或 `placeholder`。

```genui
{
  "state": { "day": "2027-03-15", "start": "09:30", "color": "#2563eb", "copies": 20, "formats": "纸质,电子" },
  "components": [
    { "type": "date", "label": "活动日期", "stateKey": "day" },
    { "type": "time", "label": "开始时间", "stateKey": "start" },
    { "type": "color", "label": "封面颜色", "stateKey": "color" },
    { "type": "number", "label": "份数", "stateKey": "copies", "min": 5, "max": 100, "step": 5 },
    { "type": "multiselect", "label": "资料形式", "stateKey": "formats", "options": [{ "value": "纸质" }, { "value": "电子" }] },
    { "type": "button", "label": "复制安排", "action": "copy", "text": "{{day}} {{start}}，资料：{{formats}}，共 {{copies}} 份，封面 {{color}}" }
  ]
}
```

你给 `number` 指定初始值时，要用范围内的数字。上下限都写时 `min < max`，`step` 必须为正。步长从 `min` 起算，省略 `min` 时从 0 起算。没指定初始值时，控件优先用 `min`，否则用 0（如果 `max` 为负就用 `max`）。

用户清空数字框或填入无效数字时，卡片只把这次输入当作编辑草稿，不保存，也不发送。引用这个值的文字暂时显示「—」，相关公式会报错。用户填入有效数字后，公式会重新计算，卡片按钮也能继续复制参数或发送消息。

如果用户已开启保存，点「清除并重置」会丢弃草稿，删除这张卡片的保存记录，恢复所有控件和计划勾选的初始状态，并停止保存。

`multiselect` 的 `options` 每项都要写 `value`，可加 `label`，两者均为 1–120 字符的非空文字。`value` 不能重复或含英文逗号。你在 `state` 中用英文逗号连接已有的选项值，逗号旁不加空格，不能重复，不能写成数组。

## `{{key}}` 引用

你在文字里写 `{{key}}` 就能引用当前值或 `computed` 里的计算结果。布尔值显示为“开”或“关”。引用不存在的键时，原样保留 `{{key}}`。

可以插值的位置：

- stat 的 label、value、delta、note
- table 的 title、caption、列名和单元格文字
- timeline 的 title、time、description
- callout 的 title、text
- markdown 的 text、divider 的 label、progress 的 label 和 note
- tags、kv、steps、list 的标题和条目文字
- plan 的 title、goal、deadline、label、time、output、note、owner 和子任务文字
- button 的 `text`

控件自身的 label、options 与 chart 不替换 `{{key}}`。你要让图表跟着参数变化，写 `series[].formula`。

## 按钮

`button` 的 `action` 只有两种：

- `copy`：把 `text`（插值之后）复制到剪贴板。
- `send`：用户点一下不会直接发出。先弹出一条确认条，把这段文字原样亮出来，用户点“确认发送”之后，它才作为用户的消息排进当前会话。文本上限 4000 个字符，超出的部分截掉。

你要填非空的 `label` 与 `text`。省略 `action` 会默认发送前确认，建议明确写 `copy` 或 `send`，其他值会让整张卡片校验失败。

卡片执行不了命令，改不了文件，也调用不了工具。所以不要写成“我已经帮你改好了”这种事后的口气，`send` 里放的是一条请用户点头的后续提问。

## 完整例子

调参并带两个按钮：

```genui
{
  "state": { "env": "staging", "retries": 3, "verbose": false },
  "components": [
    {
      "type": "select",
      "label": "目标环境",
      "stateKey": "env",
      "options": [
        { "value": "staging", "label": "预发布" },
        { "value": "prod", "label": "生产" }
      ]
    },
    { "type": "slider", "label": "重试次数", "stateKey": "retries", "min": 0, "max": 10, "step": 1 },
    { "type": "checkbox", "label": "输出详细日志", "stateKey": "verbose" },
    {
      "type": "callout",
      "tone": "info",
      "text": "当前选择：环境 {{env}}，重试 {{retries}} 次，详细日志 {{verbose}}。"
    },
    {
      "type": "button",
      "label": "按这组参数继续",
      "action": "send",
      "text": "请按环境 {{env}}、重试 {{retries}} 次、详细日志 {{verbose}} 继续。"
    },
    { "type": "button", "label": "复制参数", "action": "copy", "text": "env={{env}} retries={{retries}}" }
  ]
}
```

## 速查

| type     | 字段                            | 必填                | 上限                   |
| -------- | ------------------------------- | ------------------- | ---------------------- |
| select   | label、stateKey、options        | stateKey、options   | 50 项                  |
| radio    | label、stateKey、options        | stateKey、options   | 50 项                  |
| slider   | label、stateKey、min、max、step | stateKey            | max 必须大于 min       |
| checkbox | label、stateKey、defaultChecked | stateKey            |                        |
| input    | label、stateKey、placeholder    | stateKey            |                        |
| date | label、stateKey | label、stateKey | `YYYY-MM-DD`，有效日期，年份不能为 0000，默认空字符串 |
| time | label、stateKey | label、stateKey | 24 小时制 `HH:mm`，默认空字符串 |
| color | label、stateKey | label、stateKey | `#rrggbb`，默认 `#2563eb` |
| number | label、stateKey、min、max、step | label、stateKey | 数字，初始值要符合范围和步长 |
| multiselect | label、stateKey、options | label、stateKey、options | 1–50 项，默认空字符串 |
| button   | label、action、text             | label、text | send 的 text 4000 字符 |

回到[索引](../README.md)。
