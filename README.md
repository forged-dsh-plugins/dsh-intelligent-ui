# dsh-intelligent-ui / Intelligent UI for DeepSeek Harness

> Mark: 这个项目是vibe出来的，尽管经过了部分的代码审查，但是仍然难以保证质量
> 如需确认，还请联合Agent确认细节

## 这啥？/ What's this

给 DeepSeek Harness 用的对话富组件。告别奇妙的ASCII小动画。

想看看这 49 种组件长什么样，[请您移步到组件图集][gallery]。想自己写一张卡片，可以翻翻[组件写法和例子][guides]。要装到自己的 DSH 上，看[安装与使用][install]。

## 啥时候用我？/ When to use it

实在是受不了你的AI长篇大论一大堆东西的时候，富组件显然可以更好的表达你的需求。

比如您想知道，人数翻倍，预算还够不够？让 AI 把人数做成滑块，您拖一下就能看到新的合计。改一改材料单价，还能看不同人数的费用曲线怎么变。想试试，看看[这张预算卡片的写法][budget]。

想看图里每个点的数值，您可以点「查看表格」，勾选行和列，复制数据、导出 CSV，或者带着选中的数据追问。追问时请您看一眼预览，点「确认发送」才会发到对话里。

您也可以让 AI 把方案并排比较，出几道自测题，或者画一张能逐步讲解的示意图。卡片放不下就点「全屏」。想在刷新后接着填表、勾计划里的子任务，请点「在此标签页保存」。这些修改只存在当前标签页，别往里填密码或密钥。

## 断网也能用吗？

已经打开的卡片可以在浏览器里算数、画图。地图只按给定的经纬度画点、连线和区域，不查路，也不能拿来导航。您要继续问 AI，仍然得连得上 DSH 和模型服务。

卡片里的图片集（`gallery`）、音频和视频会先列出来源，等您点了加载才访问资源。单张图片和 HTML 预览可能自动请求外部资源，离线时别依赖外链。预览里的脚本可以在沙箱中运行，别把敏感内容放进预览。AI 写的 `button` 只能复制文字或请您确认发送，不能替您执行命令、改项目文件。

[gallery]: document/assets/components/COMPONENTS_ASSET.md
[guides]: document/agents/README.md
[budget]: document/agents/genui/formula.md
[install]: document/install/README.md
