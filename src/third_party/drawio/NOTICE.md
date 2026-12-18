# draw.io 查看器

`viewer.min.js` 是 draw.io 的图表查看器，本项目只用它把 `drawio` 围栏里的 `mxGraphModel` XML 画成图。文件原样使用，没有改动。

## 来源

- 上游仓库：jgraph/drawio，<https://github.com/jgraph/drawio>
- 版本：v32.6.10（文件内的 `VERSION` 常量与仓库标签的 `VERSION` 文件都是 32.6.10）
- 上游路径：`src/main/webapp/js/viewer.min.js`
- 上游提交：2c345c6a69a01ef2bfba0c414c144126f0e3185f

## 许可证

Apache License 2.0，全文见同目录的 [LICENSE](LICENSE)，原文取自 <https://github.com/jgraph/drawio/blob/v32.6.10/LICENSE>。

上游 README 另外说明：图标集、模具库和图模板不允许作为软件素材并入 Atlassian 产品或其市场分发的产品。这条限制不针对终端用户导出的图，也不影响本项目，本项目只使用查看器脚本。

## 文件内带有的第三方声明

`viewer.min.js` 是压缩后的打包文件，开头保留了它打包进去的第三方库声明。本项目没有改动这些声明。文件里能直接读到的有：

- DOMPurify 3.4.17，Apache License 2.0 与 Mozilla Public License 2.0 双许可
- regenerator-runtime，MIT
- pako 2.2.0，MIT 与 Zlib 双许可

上游 README 说明其余第三方 JavaScript 库均为与 Apache 2.0 兼容的许可证。

## 更新方法

1. 从上游标签取出 `src/main/webapp/js/viewer.min.js`，替换本目录的同名文件。
2. 核对文件内 `VERSION` 常量与标签的 `VERSION` 文件一致。
3. 重新读取文件开头的第三方声明，更新上面那一节。
4. 若上游许可证有改动，同步替换 `LICENSE`，并在本文件写明新的标签与提交。
