# drawio 围栏

围栏内容是原始 XML，适合需要自己安排位置的示意图，例如分层架构图。drawio 是画示意图的工具，它的图数据以 `mxGraphModel` 为根元素，`mxfile` 是外边再包一层的另一种写法，两种都能渲染。

直接写明文 XML，不要写从 drawio 导出时压缩或编码过的那种长字符串。

## 坐标全部手写

系统不会自动排布，所以必须给出明确的坐标。图里的每个元素是一个 `mxCell`，节点用 `vertex="1"` 标记，连线用 `edge="1"` 标记。

渲染前会做一轮布局检查。下面这些是结构性错误，会拦住画布，用户看到的是原因和源码：

- 每个节点（`vertex="1"`）都要有 `mxGeometry`，并写出数字类型的 `x`、`y`、`width`、`height`。缺任何一项会拦。
- 每个 `mxCell` 都要有唯一的 `id`，重复的 id 会拦。
- 连线（`edge="1"`）的 `source` 与 `target` 必须指向已存在的 id，悬空连线会拦。
- 标准结构里有 `id="0"` 与 `id="1"` 两个根单元：`"0"` 是默认的父节点，`"1"` 是默认图层，其余单元的 `parent` 指向 `"1"`。这两个要留着。

下面这些是提醒，写在卡片里，不挡画布：

- 两个节点重叠达到较小者面积的 20% 会提醒。
- 写了 `pageWidth` 与 `pageHeight` 时，节点超出这个范围会提醒。
- 节点超过 120 个时不再检查重叠，也不建议画这么大的图，应拆分。

先规划好网格再填坐标：同一层的节点使用相同的 y，间距留足。

## 最小例子

```drawio
<mxGraphModel pageWidth="400" pageHeight="200">
  <root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="a" value="客户端" style="rounded=1;whiteSpace=wrap;" vertex="1" parent="1">
      <mxGeometry x="40" y="60" width="120" height="60" as="geometry"/>
    </mxCell>
    <mxCell id="b" value="服务端" style="rounded=1;whiteSpace=wrap;" vertex="1" parent="1">
      <mxGeometry x="240" y="60" width="120" height="60" as="geometry"/>
    </mxCell>
    <mxCell id="e1" value="请求" edge="1" source="a" target="b" parent="1">
      <mxGeometry relative="1" as="geometry"/>
    </mxCell>
  </root>
</mxGraphModel>
```

## 和其他围栏的关系

- 不想手写坐标、只需要按层排布，用 genui 的 `flow`，见[技术内容组件](../genui/components-technical.md)。
- 流程图、时序图、状态图用 mermaid，见 [mermaid 围栏](../mermaid/fence.md)。
- drawio 围栏不走 genui 的自动校验，上面的结构错误在渲染前检查。

回到[索引](../README.md)。
