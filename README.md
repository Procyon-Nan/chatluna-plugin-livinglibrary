# chatluna-plugin-livinglibrary

LivingSystem 构筑的知识库插件，让 bot 通过读取标准的 markdown 知识文档，对问题进行严谨、高精度的查证及回复。

## 安装

在 ChatLuna v2 的「市场」中搜索 `chatluna-plugin-livinglibrary` 并安装，从侧栏「能力 → LivingLibrary」进入管理页。

如果用命令行管理实例，先安装包，再在实例配置中加载 `chatluna-plugin-livinglibrary`。

```sh
chatluna add chatluna-plugin-livinglibrary
```

## 导入文档

1. 在「知识集」页点「新建知识集」，输入名称，例如「ChatLuna v2 使用手册」。
2. 打开知识集，点「上传文档」选择一份或多份 `.md` 文件。已经分好目录的手册可以从旁边的下拉菜单选择「上传目录」，保留原有文件名和层级。
3. 核对文件清单，点「开始导入」。更新同一路径的文件时，先勾选「覆盖同名文档」。

文档使用 UTF-8 编码。每份最大 2 MiB，每批最多 100 份文件、合计 10 MiB。上传整个目录时，目录内的文件也须为 `.md`。

打开「知识集索引」可以看到文件和章节。比如在 `对话预设.md` 里写下 `## 导入已有预设`，索引就会多出一条同名链接，点击可跳到正文。索引收录一级和二级标题，只有正文的文件也能按文件名查阅。管理页顶部的「查询」可以搜知识集、目录、文件名和正文。

## 让 bot 查阅知识集

在「对话设置 → 能力 → LivingLibrary」开启「启用知识库功能」，默认关闭。选择这份对话设置可以使用的知识集。留空表示全部可用，包括以后新增的知识集。

例如，在技术支持群的对话设置中只选「ChatLuna v2 使用手册」。群友问「朋友发来的对话预设怎么导入？」时，bot 可以用 `living_library_search` 搜索「预设」，再用 `living_library_read` 阅读命中的文档。已知位置时也可以直接读取索引、文档或章节。搜索和读取都限于该群可见的知识集。

## 文档保存在哪里

默认目录是 ChatLuna 运行目录下的 `data/livinglibrary`，可在「LivingLibrary → 插件配置」中修改。每个知识集单独保存，文档保留为 Markdown 文件。在管理页编辑正文并保存，或用本地编辑器修改文件后，插件会自动更新索引。`_index.md` 由插件维护。

## 从源码构建

在 ChatLuna v2 模板项目中使用 Node.js 24+ 和 Yarn 4。安装工作区依赖后，在插件目录运行 `yarn build`。开发管理页时，在插件目录运行 `yarn dev`，另开终端在模板根目录运行 `yarn start`。
