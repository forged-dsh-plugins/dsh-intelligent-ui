# 进度与状态

这篇讲表达“做到哪了”的几个组件：进度条、状态标签、键值表、步骤条、带状态的清单、计划套件。你要汇报进度、列检查结果或者排计划时读它。时间线在[展示组件](components-display.md)。

## progress

进度条。`label` 必填，`value` 是数字，超出 `max` 会被夹到边界。`max` 缺省 100。`tone` 取 neutral、info、success、warning、error。

批次进度这类“做了几成”的信息用 `progress`，比在表格里写"3/8"直观，不要同时再用一段文字复述百分比。

## tags

一排状态标签。`items` 的每项可以是字符串，也可以是 `{ "label": "…", "tone": "success" }`。`tone` 缺省 neutral，最多 24 个。

标签用来说明状态分布，一屏里别超过三排。`tone` 只用来区分严重程度（成功绿、进行中蓝、待办灰、警告橙、失败红），不要当成装饰配色。

## kv

紧凑的键值表，适合元信息。每项是 `{ "key": "…", "value": "…" }`，两项都非空才显示，最多 30 项。

键值表适合放分支名、改动量、时间这类短元信息，值超过一行的长句子放回正文。

三个一起用的例子：

```genui
{
  "components": [
    { "type": "progress", "label": "批次进度", "value": 3, "max": 8, "tone": "success", "note": "下一批是执行器最小闭环" },
    { "type": "tags", "title": "各批状态", "items": [
      { "label": "已收工", "tone": "success" },
      { "label": "进行中", "tone": "info" },
      { "label": "粗排", "tone": "neutral" }
    ] },
    { "type": "kv", "title": "这次改动", "items": [
      { "key": "分支", "value": "main" },
      { "key": "改动", "value": "+412 −87" }
    ] }
  ]
}
```

## steps

横向步骤条，最多 12 步。每项含 `label`，`state` 取 done、current、next、todo、error，缺省 todo，可选 `note` 写在标签下面。步骤多于 6 个时改成纵向 timeline 更好读。

```genui
{
  "components": [
    { "type": "steps", "items": [
      { "label": "设计", "state": "done" },
      { "label": "实现", "state": "current", "note": "批 3" },
      { "label": "联调", "state": "todo" },
      { "label": "验收", "state": "todo" }
    ] }
  ]
}
```

## list

带状态标记的清单，最多 40 项。每项是字符串，或 `{ "text": "…", "state": "done", "note": "…" }`。`state` 取 done、error、warning、info、todo、none，缺省 todo，写 none 就不显示标记。

审查报告这类逐条列结果的场景用它：通过的用 done、失败的用 error、需要人决定的用 warning。条目超过十五条就换 table，别让清单长到要滚很久。

```genui
{
  "components": [
    { "type": "list", "title": "检查项", "items": [
      { "text": "类型检查", "state": "done", "note": "0 个错误" },
      { "text": "单测", "state": "done", "note": "45 条通过" },
      { "text": "构建产物", "state": "warning", "note": "体积涨了 5.5 kB" }
    ] }
  ]
}
```

## plan

计划套件，纵向阶段列表。用户说“快速出个小计划”或“大计划”时用它。

字段：

- `title` 是计划名。`goal` 是一句话目标，`deadline` 是整个计划的截止时间，都可省略。
- `items` 每项是一个阶段，最多 24 个阶段。每项含 `label`（必填）、`state`（done、current、next、todo、error，缺省 todo。next 表示下一块，还没开工，圆环不计入完成）、`time`（时间或工期）、`output`（这一步交付什么）、`note`（风险或依赖）、`owner`（谁负责）。
- `tasks` 是阶段里的子任务数组，每个阶段最多 10 条。每项是字符串，或 `{ "text": "…", "state": "done" }`。

用户勾选子任务时，顶部圆环按已勾选的子任务比例更新。整份计划都没有子任务时，圆环才按已完成的阶段计算。用户可以收起阶段详情，也可以开启[在此标签页保存](fence-and-card.md)，刷新后恢复勾选。勾选不会改变阶段的 `state`，也不会发消息让你开始执行。

规模跟话走：小计划三到五个阶段，不写子任务，`output` 一句话点明交付。大计划阶段里带 `tasks` 和 `time`，开头可以用一句话 `goal` 说清做到什么算完。计划里只放真实要做的步骤，不凑数。执行中的计划再次输出时，用 `state` 标出走到哪一步，别把整张计划重写成进度报告。

小计划：

```genui
{
  "components": [
    {
      "type": "plan",
      "title": "加缓存的小计划",
      "goal": "首页接口响应降到 200ms 以内",
      "items": [
        { "label": "量一次现状", "time": "半小时", "output": "基线耗时数字" },
        { "label": "给热点查询加 Redis 缓存", "time": "半天", "output": "缓存分支可运行" },
        { "label": "复测并对比", "time": "半小时", "output": "前后对比数字" }
      ]
    }
  ]
}
```

大计划（节选，阶段超过六个照常支持）：

```genui
{
  "components": [
    {
      "type": "plan",
      "title": "播放器重写大计划",
      "goal": "替换掉旧实现并通过 45 条回归用例",
      "deadline": "10 月 20 日",
      "items": [
        {
          "label": "阶段一 · 渲染内核",
          "state": "done",
          "time": "3 天",
          "owner": "渲染组",
          "output": "新版渲染管线合入 main",
          "tasks": [
            { "text": "时间轴数据结构", "state": "done" },
            { "text": "帧同步策略", "state": "done" }
          ]
        },
        {
          "label": "阶段二 · 交互层",
          "state": "current",
          "time": "2 天",
          "output": "进度条与倍速可用",
          "note": "依赖阶段一合入后才能开测",
          "tasks": ["进度条拖拽", "倍速切换"]
        },
        {
          "label": "阶段三 · 回归与切换",
          "state": "todo",
          "time": "1 天",
          "output": "45 条用例全绿后删旧代码"
        }
      ]
    }
  ]
}
```

## 速查

| type     | 字段                          | 必填                       | 取值与上限                    |
| -------- | ----------------------------- | -------------------------- | ----------------------------- |
| progress | label、value、max、tone、note | label、value               | max 缺省 100                  |
| tags     | title、items                  | items                      | 24 项                         |
| kv       | title、items                  | items[].key、items[].value | 30 项                         |
| steps    | title、items                  | items[].label              | 12 步                         |
| list     | title、items                  | items                      | 40 项                         |
| plan     | title、goal、deadline、items  | items[].label              | 24 个阶段，每阶段 10 条子任务 |

回到[索引](../README.md)。
