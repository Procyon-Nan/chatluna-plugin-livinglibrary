# LivingLibrary 开发规范

LivingLibrary 是 ChatLuna v2 的知识库插件，npm 包名为 `chatluna-plugin-livinglibrary`。

## 项目规范

- 通用协作规则保留在本文件，插件使用说明放在 `README.md`，设计决策放在 `.agent/note/`。
- 除受控配置之外不在源码中写密钥；本地 `.env`、上传数据、依赖目录、构建输出和临时文件不进入交付源码包。
- 临时文件、脚本、截图与验证产物统一放入 `tmp/`。交付前执行构建、类型检查和针对主要业务闭环的集成验证，按实际结果更新交付文档。

## 参考项目

- [LivingLibrary v1 设计草稿](doc/v1/design.md)、[文档转换方案](doc/v1/document-conversion.md)与[知识载体调研](doc/v1/knowledge-representation-research.md)：保留自旧 Koishi 仓库的 `12dc5b3`。文中的框架接口和本地路径指向 v1 开发环境。
- [ChatLuna v2 开发文档](https://github.com/ChatLunaLab/doc)、[框架源码](https://github.com/ChatLunaLab/v2-mirror) 与 [插件开发模板](https://github.com/ChatLunaLab/boilerplate)：核对 v2 插件接口和开发环境。

## 代码与设计

- 拒绝防御性编程和防御性设计。围绕已确认的需求、类型和接口契约实现，不为假设中的异常叠加判空、兜底、重试、兼容分支或抽象层。
- 在实际输入边界处理明确的校验和失败场景；内部代码遵循已建立的契约，不重复检查同一条件。契约被破坏时暴露具体错误，修复问题来源，不用默认值、空结果或静默捕获掩盖问题。
- 禁止大块、多重嵌套的三元表达式，尤其是 JSX 中连续嵌套的条件渲染。多分支使用清晰的 `if`、提前返回、具名函数或职责明确的组件；简单二选一可以使用单层三元表达式。
- 优先保证代码可读性。变量、分支和组件应直接表达业务含义，不为压缩行数将多个判断和操作挤在一起。

## 说明与表达

以下约定适用于用户沟通、项目文档、代码注释与界面文字。

- 直接陈述实现、行为、结果和依据。禁止使用“这不是……”“这不代表……”等防御性、甩锅式说明，不添加与当前问题无关的免责声明。
- 需要说明能力范围时，用具体事实表达，例如“任务在当前页面内计时，关闭页面后暂停”，避免用免责式否定句代替行为说明。
- 不使用“可能”“大概”“也许”“未必”等模糊措辞替代核实。技术结论应以源码、文档、运行记录或实际验证为依据。
- 尚未核实的内容必须核实清楚，如果无法查证应当及时汇报；需要用户决定的需求直接提出问题。不得把推测写成确定结论。

## 代码结构

```text
livinglibrary/
├── src/
│   ├── index.ts                    # 插件配置、组装与生命周期
│   ├── knowledge/
│   │   ├── library.ts              # 业务入口、写入队列与主题快照
│   │   ├── files.ts                # 磁盘读写、扫描与路径约束
│   │   ├── watcher.ts              # 文件事件合并与监听释放
│   │   ├── markdown.ts             # 单文档标题、范围与版本解析
│   │   ├── topic-index.ts          # 主题目录及 _index.md 构建
│   │   ├── search.ts               # 知识集、条目名称与正文查询
│   │   └── reader.ts               # 引用、章节与分页读取
│   ├── integrations/
│   │   ├── bot.ts                  # 系统提示词与工具注册
│   │   ├── maintenance.ts          # 管理 Skill 生命周期与写入权限检查
│   │   ├── write.ts                # Bot 写操作与新知识集的可见范围
│   │   ├── routing.ts              # 会话能力设置
│   │   └── webui/
│   │       ├── actions.ts          # WebUI 状态、动作与权限
│   │       └── assets.ts           # 前端资源挂载与开发重载
│   └── shared/
│       ├── catalog.ts              # Bot 与插件配置预览共用的主题目录提示词
│       ├── locales.d.ts            # 宿主前端的 YAML 语言文件类型
│       ├── contracts.ts            # 公开数据结构
│       ├── limits.ts               # 保留索引名称与上传限制
│       └── webui.ts                # WebUI 状态与动作契约
├── client/
│   ├── index.ts                    # 页面注册
│   ├── page.tsx                    # 页面组合、主题和路径导航
│   ├── settings.tsx                # 宿主插件实例配置表单与系统提示词预览
│   ├── guide.tsx                   # 插件使用指南
│   ├── capabilities.tsx            # 对话能力规则表单
│   ├── editor-drafts.ts            # 按主题和路径保存当前标签页草稿
│   ├── components/
│   │   ├── page-outline.tsx        # 配置与指南共用的页内目录
│   │   ├── topic-list.tsx          # 知识集分栏目录与一级条目入口
│   │   ├── library-search.tsx      # 跨知识集查询与结果浮层
│   │   ├── topic-workspace.tsx     # 当前主题的文档与索引视图、主题操作菜单
│   │   ├── file-tree.tsx           # 可展开的目录树与文件操作
│   │   ├── document-editor.tsx     # 正文编辑与章节导航
│   │   ├── topic-index.tsx         # 主题索引展示
│   │   ├── upload-dialog.tsx       # 上传状态、入口与拖放区域
│   │   └── management-dialogs.tsx  # 新建、移动、删除与确认表单
│   ├── hooks/use-collection-transition.ts # 知识集标题位移动画与总览滚动位置
│   ├── hooks/use-document-editor.ts # 加载、草稿、保存与未保存状态
│   └── style.css                   # 页面样式
├── tests/
│   ├── markdown.test.mjs           # 标题解析与引用
│   ├── library.test.mjs            # 管理、索引、读取与监听
│   ├── plugin.test.mjs             # 宿主接入与生命周期
│   ├── maintenance.test.mjs        # 管理 Skill 与 Bot 写入闭环
│   └── browser/editor.smoke.mjs    # 路由草稿、版本刷新与故障恢复
├── scripts/                        # 开发、构建与清理脚本
├── skills/livinglibrary-maintenance/SKILL.md # Bot 写入知识库前阅读的规范
├── doc/                            # 调查指南、调查结果与 v1 原文
├── .agent/note/                    # 工作流与设计决策
├── package.json                    # 包入口、依赖与命令
├── tsconfig.json                   # 服务端编译配置
├── tsconfig.client.json            # 前端类型检查
├── .gitignore                      # 本地文件与产物忽略规则
├── AGENTS.md                       # 开发规范
├── README.md                       # 插件说明
├── CHANGELOG.md                    # 版本变更记录
└── LICENSE                         # AGPL-3.0-only
```

目录树记录当前已落地文件。新增、删除、移动或重命名文件时同步更新本节。

### 模块边界

- `knowledge/` 不导入 ChatLuna、Cordis 或前端模块；`integrations/` 调用知识库业务入口，负责宿主参数与权限。
- `Library` 独占主题快照、写入队列和业务订阅通知。文件模块返回磁盘结果，监听模块报告主题变化，索引与读取模块不执行磁盘操作。
- 前端对 `src/` 的引用限于 `shared/`；共享模块保持浏览器可用，内部缓存、文件句柄和宿主注册对象留在所属模块。
- 页面拥有主题与路径导航，编辑 hook 管理正文加载与保存，`editor-drafts.ts` 按主题和路径维护跨路由草稿及 sessionStorage；上传组件拥有待上传文件，管理弹窗拥有输入值。
- 模块优先使用普通函数；只有长期状态或资源生命周期需要独立所有者时才新增类。

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [README.md](README.md) | 插件现状、开发命令、构建与发布方法 |
| [CHANGELOG.md](CHANGELOG.md) | 各版本的变更记录 |
| [doc/knowledge-document-research-guide.md](doc/knowledge-document-research-guide.md) | 知识文档存储、组织与维护方式的调查任务及交付要求 |
| [doc/LivingLibrary_知识文档存在形式调查_2026-11-29.md](doc/LivingLibrary_知识文档存在形式调查_2026-11-29.md) | 文档形式调查结果，候选方案与证据记录 |
| [.agent/note/README.zh.md](.agent/note/README.zh.md) | Agent Note 的撰写格式、分类、状态转换和归档规则 |

Agent Note 只保留工作流入口，具体记录通过生命周期、类别目录及文内交叉链接查找，不逐篇追加到本索引。
