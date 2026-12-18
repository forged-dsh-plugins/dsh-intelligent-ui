# 安装与使用

这个仓库是 DeepSeek Harness（DSH）的一个插件包，名字叫 `dsh-genui`。装上之后，AI 回复里的 `genui`、`mermaid`、`drawio` 围栏会渲染成卡片。

## 前提

- DSH 0.3.0-rc.2 或更高。插件用到了 0.3 才有的会话投影和回合结束事件，更早的版本上会在加载后失效。
- Node 22 以上和 pnpm 10。
- 只有从源码安装时才需要 Node 和 pnpm。装 `.tgz` 不用。

## 三种装法

### 从本地目录装

适合想改代码或者跟着仓库走的人。先装依赖、再构建：

```bash
cd dsh-intelligent-ui
pnpm install --frozen-lockfile
pnpm run build
```

`dist/` 不在 git 里，必须先构建，不然链接过去的目录里没有可加载的文件。

然后在 DSH 的 **Plugins** 面板里点 **Add plugin**，填这个目录的绝对路径。如果你在用 DSH 的 Agent，也可以让它调 `plugin_manager` 的 `install_bundle`，`target` 填同一个路径。

本地目录安装是链接，不是复制。之后 `git pull` 再 `pnpm run build` 就更新了，不用重装。

### 从 .tgz 装

适合想把一个固定版本分发给别人的情况。在有源码的机器上打包：

```bash
pnpm install --frozen-lockfile
pnpm run build
pnpm pack
```

得到 `dsh-genui-0.1.0.tgz`，大约 6.3 MB，里面带着构建好的 `dist/`、组件文档和截图。把它拷到目标机器，让 Agent 用 `plugin_manager` 的 `install_bundle` 指向这个文件的路径。

`.tgz` 是快照，更新要重新打包再装一次。

### 从 git 仓库装

把仓库推到 GitHub 或别的 git 服务之后，`install_bundle` 的 `target` 可以填仓库地址。这样别人不用克隆，DSH 自己拉取。这一条我还没在这个包上试过，推上去之后先在一台干净机器上走一遍再写进对外说明。

## 装完怎么确认

**Plugins** 面板里会多一行“回答里的图形界面”。它是 `enabled` 就行。

然后开一个新会话，让 AI 画一张表或者一个图表。输入框右下角有一个胶囊写着“界面 · 积极”，那是全局使用倾向，点开能切三档：

- **积极**：AI 会主动用组件，对比、趋势、流程这类场景不等你说。
- **适中**：只在你明确要图表、卡片时才用。
- **关闭**：不给 AI 任何提示，只在你点名要某种卡片时才写。

这个设置存在 `~/.dsh/genui-settings.json`，所有会话共用。

## AI 写错了卡片会怎样

AI 写完一条回复，插件会自动检查里面的每张 `genui` 卡片。有错的卡片不显示，页面上是一行“组件生成失败”，同时插件把错误原因发给 AI，让它在同一回合里重发一次。每个回合最多自动修正两次。

Mermaid 和 `drawio` 围栏不走这套检查，语法错误会直接显示在卡片里。

## 常见问题

**面板里找不到这一行。** 先看 `dist/` 目录在不在。本地目录安装最常见的失败就是没构建。

**加载了但 AI 不画卡片。** 看胶囊是哪一档，关闭档位下 AI 不会主动用。

**画出来的卡片和文档里的不一样。** 浏览器可能有旧缓存，硬刷新一次。

**想卸载。** 在 **Plugins** 面板里移除，或者让 Agent 调 `remove_bundle`。设置文件 `~/.dsh/genui-settings.json` 不会跟着删，要手动清。

## 包里带了什么

`files` 里写了四样：`dist/` 是构建产物，`document/agents/` 是给 AI 读的组件文档（构建时复制到 `dist/agents/`，AI 加载 `genui` skill 时读），`document/assets/components/` 是组件截图，`cordis.patch.yml` 告诉 DSH 怎么挂这个插件。

`src/third_party/drawio/` 是 draw.io 的查看器，Apache-2.0，许可证和来源说明在同一个目录里，跟着 `dist/assets/drawio/` 一起分发。
