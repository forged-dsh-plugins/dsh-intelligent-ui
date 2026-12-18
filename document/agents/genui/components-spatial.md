# 地图与交互示意图

## 按经纬度画地点、路线或区域

你有经纬度时，用 `map` 在浏览器本地绘图。图上北下南，用户可以放大后平移，也可以点选地点、路线或区域看说明。卡片不加载在线底图，不查地址，连线只按给定坐标绘制，不能用于道路导航。

```genui
{
  "components": [{
    "type": "map", "title": "采样区示例（假设坐标）",
    "markers": [
      { "id": "west", "label": "西站", "lat": 30, "lng": 120 },
      { "id": "east", "label": "东站", "lat": 30, "lng": 120.04 }
    ],
    "routes": [{ "label": "站点连线", "points": ["west", "east"] }],
    "regions": [{ "label": "采样区", "points": ["west", "east", { "lat": 30.02, "lng": 120.02 }] }]
  }]
}
```

## 分步讲解节点间的关系

你要自己安排节点位置、让用户移动节点或逐步查看高亮，用 `schematic`。`x`、`y` 分别是距左边、上边的百分比。用户拖动节点或用方向键调整位置后，可以点「恢复位置」。只要自动分层并标明节点状态，用 [flow][flow]。

```genui
{
  "components": [{
    "type": "schematic", "title": "温度显示流程",
    "nodes": [
      { "id": "sensor", "label": "传感器", "x": 20, "y": 50 },
      { "id": "screen", "label": "显示屏", "x": 80, "y": 50 }
    ],
    "edges": [{ "from": "sensor", "to": "screen", "label": "温度值" }],
    "steps": [
      { "label": "采样", "active": ["sensor"] },
      { "label": "更新读数", "active": ["sensor", "screen"] }
    ]
  }]
}
```

## 速查

你可以给两种图加 `title`（最长 160 字符）。`id` 最长 64 字符且在同一组里唯一，`label` 最长 80 字符，`note` 最长 500 字符。文字去掉首尾空白后不能为空。下表中 `?` 表示可选。

画 `map` 时，你至少要提供一个地点、一条路线或一个区域。只画路线或区域时，可以省略 `markers`，直接在 `points` 里填经纬度。

| 字段 | 每项写法 | 限制 |
| --- | --- | --- |
| `map.markers?` | `{id, label, lat, lng, note?}` | 最多 64 个地点。纬度 −90 至 90，经度 −180 至 180 |
| `map.routes?`、`map.regions?` | `{label, points, note?}` | 各最多 12 项。每项最多 128 个点，路线至少 2 个不同坐标，区域至少 3 个。`points` 可混用地点 id 和 `{lat, lng}`。东西经 180° 算同一经线 |
| `map.grid?` | 布尔值，默认 true | 控制是否显示经纬网 |
| `schematic.nodes` | `{id, label, x, y, note?}` | 1–40 个节点，坐标均为 0–100 的数字 |
| `schematic.edges?` | `{from, to, label?}` | 最多 80 条，两个端点必须引用不同的已有节点 id |
| `schematic.steps?` | `{label, active, note?}` | 最多 24 步。`active` 是本步要高亮的 1–40 个已有节点 id 组成的数组 |

回到[索引][index]。

[flow]: components-technical.md
[index]: ../README.md
