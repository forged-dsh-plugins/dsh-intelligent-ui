# AGENTS.md

> Sup Agents! Only this line is force to be left as it is written by human beings :_, Go straght to the point, Ahead for brief of here and later ahead for the document/ to seek what you need ;)

这个仓库是 DSH 的一个 bundle（插件包），名字叫 `@forged-dsh-plugins/dsh-intelligent-ui`。这里只放路标，具体内容都在 [document/](document/README.md) 里。

| 你要做什么               | 去哪里                                                                        |
| ------------------------ | ----------------------------------------------------------------------------- |
| 安装并使用这个插件       | 本文下面一节，完整说明见 [document/install/](document/install/README.md)      |
| 改代码、提 PR            | [document/contrib/](document/contrib/README.md)                               |
| 查组件怎么写、字段和上限 | [document/agents/](document/agents/README.md)                                 |
| 看组件长什么样           | [document/assets/components/](document/assets/components/COMPONENTS_ASSET.md) |

## 安装

`dist/` 不在 git 里，是本地构建出来的，所以要先装依赖、再构建，不然链接过去的目录里没有可加载的文件：

```bash
pnpm install --frozen-lockfile
pnpm run build
```

安装走 `plugin_manager` 工具的 `install_bundle`，`target` 填这个仓库的绝对路径。不要用 shell 命令去改 profile 的 `package.json` 或 `cordis.patch.yml`，`install_bundle` 自己会做这些：

```
plugin_manager  action=install_bundle  target=/path/to/dsh-intelligent-ui
```

装完之后看返回的 `application` 字段。`applied` 表示已经生效，别的值会带 `nextStep` 说明下一步。
