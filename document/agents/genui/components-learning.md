# 对比与练习

## 只看方案差异

你要按相同维度比较几个方案，用 `compare`。用户可以勾选「仅看不同」，隐藏整行文字都相同的项目。需要排序、筛选或导出时，改用 [table][table]。

```genui
{
  "components": [{
    "type": "compare", "title": "课堂安排示例", "columns": ["上午班", "下午班"],
    "differencesOnly": true,
    "rows": [
      { "label": "教室", "values": ["一楼", "一楼"] },
      { "label": "开课时间", "values": ["09:00", "14:00"] }
    ]
  }]
}
```

## 让用户先试，再看解答

你要出单选题，用 `quiz`。用户点「检查答案」后，卡片才显示解释和得分。答案写在卡片源码里，适合自测，不适合保密考试。作答结果不会自动发回对话。

```genui
{
  "components": [{ "type": "quiz", "questions": [{
    "question": "一枚均匀硬币独立抛两次，恰好一次正面的概率是多少？",
    "options": ["1/4", "1/2", "3/4"], "answer": 1,
    "explanation": "正反、反正都符合条件，占四种等可能结果中的两种。"
  }] }]
}
```

要让用户回忆概念，再翻面核对，用 `flashcards`。一道题需要推导时，你可以用 `walkthrough`，让用户逐步查看提示或解答。

```genui
{
  "components": [
    { "type": "flashcards", "cards": [
      { "front": "什么是样本空间？", "back": "一次随机试验所有可能结果组成的集合。" }
    ] },
    { "type": "walkthrough", "title": "独立抛三次均匀硬币，至少一次正面的概率", "steps": [
      { "title": "找出相反的情况", "hint": "一次正面都没有会怎样？", "solution": "三次都是反面，概率是 (1/2)³ = 1/8。" },
      { "title": "求所需概率", "solution": "从 1 里减去三次反面的概率，得到 7/8。" }
    ] }
  ]
}
```

## 速查

你可以给每个组件加 `title`（最多 120 字符）。下表中 `?` 表示可选，文字去掉首尾空白后不能为空。

| type | 字段 | 数量和限制 |
| --- | --- | --- |
| compare | `columns`、`rows: [{label, values}]`、`differencesOnly?`（默认 false） | 2–4 个不同的方案名，1–24 行。方案名与行名各限 120 字符。每行按列顺序填等量字符串，每项限 600 字符 |
| quiz | `questions: [{question, options, answer, explanation}]` | 1–20 题。题干限 1000 字符，2–6 个不重复的字符串选项，每项限 600 字符。`answer` 是从 0 开始的选项下标，解释限 2000 字符 |
| flashcards | `cards: [{front, back}]` | 1–40 张，正面限 1000 字符，背面限 2000 字符 |
| walkthrough | `steps: [{title, hint?, solution}]` | 1–20 步，标题限 120 字符，提示限 600 字符，解答限 2000 字符 |

回到[索引][index]。

[table]: components-display.md
[index]: ../README.md
