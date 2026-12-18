# document

这里放四类东西。

## install/

给想用这个插件的人看的，见 [install/README.md](install/README.md)：三种装法、装完怎么确认、常见问题。

## agents/

给模型读的文档。`genui` skill 加载时先看到 [agents/README.md](agents/README.md) 这份索引，索引按主题链到各篇，模型按当前要写的内容读对应的篇。构建时整个目录复制进 `dist/agents/`，宿主从那里注册 skill。

改这里的文档就是改模型看到的说明。字段和上限以 `src/protocol/` 和 `src/post-check/` 为准，改了组件记得同步。

## assets/components/

组件截图，浅色在 `light/`，深色在 `dark/`，旁边 [COMPONENTS_ASSET.md](assets/components/COMPONENTS_ASSET.md) 是带图的组件清单，每张图配一句字段说明。

重新生成截图：

```bash
pnpm run build
node test/browser/gallery.mjs
```

要先构建，因为截图页从 `dist/assets/` 加载三个渲染引擎。

## contrib/

给贡献代码的人看的，见 [contrib/README.md](contrib/README.md)：改完怎么生效、提交前跑什么、改哪类东西去哪个目录。插件怎么运转，五条链路，见 [contrib/ARCH.md](contrib/ARCH.md)。
