# LivingLibrary

LivingSystem 的 ChatLuna v2 知识库插件。用户在 WebUI 中创建知识集并上传 Markdown，插件自动建立目录和章节索引，供 Bot 按需查阅。每份对话设置可以选择 Bot 可用的知识集。

## 使用

1. 加载 `chatluna-plugin-livinglibrary`，从宿主侧栏的「能力 → LivingLibrary」进入知识集总览（`/livinglibrary`）。点击知识集名称即可查看该集的索引。每个知识集预览最多五个一级条目，可直接打开文档或目录。进入知识集后，点击名称左侧的主页图标可返回总览。在「查询」中输入关键词，可跨知识集匹配知识集名、目录名、文件名和 Markdown 正文。点击结果即可打开对应位置。
2. 新建知识集，例如「Linux 系统」。直接上传 `.md` 文件，或先建立任意层级的目录。支持一次上传多份文件和上传目录。
3. 在左侧目录树点击名称选中目录或文档，使用目录前的箭头可单独展开或收起分支。点击文档即可在右侧阅读 Markdown 正文。目录行的操作菜单支持上传到该目录或新建子目录；「知识集索引」可打开文件，也可点击一、二级标题跳到正文对应章节。窄屏可通过「文件目录」展开树，点击文件后目录自动收起。选择「编辑正文」可修改 Markdown，保存后自动更新索引。
4. 在「对话设置 → 能力 → LivingLibrary」开启「启用知识库功能」（默认关闭），直接选择 Bot 可用的知识集。留空时全部可见，包括以后新增的知识集。Bot 可通过 `living_library_read` 先读取知识集索引 `_index.md`，再按需读取文档或章节。
5. 开启后，插件会自动向该会话的系统提示词注入知识集和根目录条目。LivingLibrary「插件配置」页可预览全部可用知识集的系统提示词。关闭功能或由宿主禁用读取工具时，该会话不会收到目录提示。

「插件配置」用于修改知识库保存目录。

文件名和手动目录结构保留。索引到 Markdown 的一级、二级标题为止；三级以下标题作为正文保留，代码块和引用中的标题不进入索引。无标题文档、标题前的前言以及一级标题下的正文都可以读取。一级标题的读取范围包括其下的二级标题，直到下一处一级标题。

支持知识集重命名与删除、目录新建、文件或目录移动和重命名、文档删除与编辑。删除操作在页面中确认；上传默认拒绝覆盖同名文件，用户可显式勾选覆盖。Markdown 内已有的相对链接保留原样，移动文件时请检查这些链接。

编辑草稿按知识集和文件路径暂存在当前浏览器标签页。切换宿主页面或刷新后，重新打开该文档可恢复草稿；保存成功或确认放弃后清除。关闭标签页后结束这份暂存。文档在其他位置更新时，无草稿的编辑器自动刷新；有草稿则保留修改并提示版本冲突，可复制需要保留的内容，再确认重新加载最新正文。

当前接收 UTF-8 `.md` 文件，单份最大 2 MiB，每批最多 100 份、总计 10 MiB。图片、附件链接保留在正文中；本版上传入口仅接收 Markdown。自动分类与模型整理留待后续版本。

## 保存与索引

`dataDirectory` 默认是 `data/livinglibrary`，相对于 ChatLuna 的运行目录，也可配置绝对路径。

```text
data/livinglibrary/
└── <知识集 ID>/
    ├── .topic.json          # 知识集名称，ID 由目录保存
    ├── _index.md           # 自动生成的完整知识集导航
    ├── 入门.md
    └── 系统运维/
        └── 部署.md
```

正文保存在真实 Markdown 文件中。WebUI 操作完成后更新索引；运行期间也监听外部编辑，启动时重建索引。索引失败的知识集在页面中显示原因，并暂停向 Bot 提供内容；修复文件后可重建索引。知识集内不支持符号链接，`_index.md` 是插件保留文件名。

单个知识集的 `.topic.json` 缺失、损坏或名称无效时，其余知识集继续加载。故障知识集以真实 ID 和具体错误展示，可重新命名以恢复元数据，也可修复磁盘文件后重建索引。新知识集先在临时目录写完元数据，再发布到正式目录，失败时清理本次临时目录。

提示词使用已经生成的内存概览，生成回复前不扫描文件、不调用额外模型。每次读取都使用最近一次索引更新后的内容，正文统一为 LF 换行。索引和正文按最多 12,000 个 UTF-16 码元分页，续读时传入上一次返回的 `nextOffset`。

## Bot 工具

`living_library_read` 参数：

| 参数 | 用途 |
| --- | --- |
| `topic` | 系统提示词中的知识集名称。 |
| `reference` | 首次查询传 `_index.md`，之后使用索引中的相对链接，如 `./系统运维/部署.md#安装`。 |
| `offset` | 续读时传上一次返回的 `nextOffset`，首次读取省略。 |

读取工具可用时，系统提示词列出可查阅的知识集及根目录条目。固定引导语和工具说明使用英文，知识集名称、目录名、文件名、章节标题和正文保留原文。工具只读，文档管理通过 WebUI 完成。插件卸载后撤回工具和提示词。WebUI 管理操作要求宿主权限等级 4。

## 源码组织

- `src/knowledge/`：知识集业务、文件访问、Markdown 解析、知识集索引与读取。
- `src/integrations/`：ChatLuna Bot 工具、提示词和 WebUI 接入。
- `src/shared/`：前后端共享的数据契约和上传限制。
- `client/components/`、`client/hooks/`：页面组件与文档编辑状态。

知识集快照与写入队列由 `Library` 统一管理。目录树和依赖规则见 [AGENTS.md](AGENTS.md)，设计依据见[模块边界记录](.agent/note/implemented/architecture/2026-11-29-module-boundaries.md)。

## 开发

在 ChatLuna 模板的 `external/livinglibrary/` 下开发，使用 Node.js 24+ 和 Yarn 4。在模板根目录运行：

```sh
yarn install
yarn workspace chatluna-plugin-livinglibrary build
```

以下命令在插件目录运行：

| 命令 | 用途 |
| --- | --- |
| `yarn dev` | 监听前端源码，重新生成 WebUI 包；模板运行 `yarn start` 并启用插件时，通知已打开的 WebUI 重载。 |
| `yarn dev:server` | 监听服务端源码并编译到 `lib/`。 |
| `yarn build` | 编译服务端、检查前端类型并生成 `dist/client.js`。 |
| `yarn clean` | 清理服务端、前端构建产物和 TypeScript 增量记录。 |
| `yarn test` | 构建后验证 Markdown 索引、文件管理、读取边界、外部编辑及宿主提示词和工具生命周期。 |
| `yarn test:browser` | 构建后使用 Playwright 验证实际 BrowserRouter 路由切换、草稿恢复、正文版本更新与故障知识集管理。 |
| `npm pack --dry-run` | 查看当前构建产物的 npm 打包清单。 |
| `npm run pub` | 清理旧产物、重新构建，并把 `package.json` 中的版本发布到 npm 公共仓库。 |

浏览器回归首次运行前执行 `yarn playwright install chromium`。使用已安装的 Edge 时，在 Bash 中执行 `LIVINGLIBRARY_BROWSER_CHANNEL=msedge yarn test:browser`。测试使用实际页面、宿主脏状态接口和插件 API，WebSocket 由隔离的本地测试传输替代。
