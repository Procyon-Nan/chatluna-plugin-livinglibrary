# LivingLibrary 知识文档存在形式调查

**项目：** ChatLuna v2 知识库插件 LivingLibrary  
**调查日期与来源查看日期：** 2026-11-29  
**范围：** 文档的保存、组织、引用、按需读取与维护；不包含触发算法、向量数据库、完整 RAG 流程或技术框架选型。

本文汇总已完成的调查结论、候选方案、同组材料推演、维护规则与来源记录。所有设计样例均在文中给出必要上下文，可作为单个 Markdown 文档阅读。正文中的 `[Sxx]` 可直接打开对应主要来源；第 11 节另列完整证据说明和补充源码链接。

## 目录

- [1 推荐结论与适用边界](#1-推荐结论与适用边界)
- [2 六个代表对象提供的实际证据](#2-六个代表对象提供的实际证据)
- [3 原始材料与整理内容如何共存](#3-原始材料与整理内容如何共存)
- [4 基本存储形式比较](#4-基本存储形式比较)
- [5 文档和章节的稳定引用](#5-文档和章节的稳定引用)
- [6 目录链接与文档关系](#6-目录链接与文档关系)
- [7 三个适合 LivingLibrary 的候选方案](#7-三个适合-livinglibrary-的候选方案)
- [8 同一组材料的入库与读取推演](#8-同一组材料的入库与读取推演)
- [9 维护和撤回的最小规则](#9-维护和撤回的最小规则)
- [10 最小起步范围与后续代价](#10-最小起步范围与后续代价)
- [11 来源与固定版本记录](#11-来源与固定版本记录)
- [附录 A 富内容章节的完整读取返回](#附录-a-富内容章节的完整读取返回)
- [附录 B 无规范标题长文档的目录返回](#附录-b-无规范标题长文档的目录返回)
- [附录 C PageIndex 限定纯函数实验](#附录-c-pageindex-限定纯函数实验)

## 1 推荐结论与适用边界

**建议以真实 Markdown 文件保存可阅读和可编辑的知识正文，增加少量持久身份元数据，并从正文生成可重建的文档目录与章节索引。** 有外部来源时保留原始资料版本；需要模型整理时另建派生知识页。原件、可读正文和整理页分别承担证据保存、日常阅读、知识综合的职责。

这项建议延续 v1 对真实 .md 的偏好，同时允许结构化索引承担查找和定位工作。历史偏好仍是本次待确认的产品选择，没有被当成 v2 的既定硬约束。当前证据未显示，为实现“系统提示词列文档 → Bot 展开目录 → 按需读取”，必须将权威正文拆为独立数据库块。

推荐起步形式是本报告的方案 A。方案 B 使用每文档一个目录包，将元数据移到旁车文件，适合附件和来源信息较多的资料。方案 C 以结构化节点为权威正文，适用于以后明确需要块复用、专用编辑器和协同编辑的情形；其外部 Markdown 编辑与迁移成本更高。

本轮只讨论保存、组织、引用与维护。系统提示词仍只展示文档名称及引用，不展开章节；不改变 Bot 自行选择是否查询的行为。触发算法、消息关联、向量库、完整 RAG 流程与技术框架选型均不在本报告范围内。

证据分为四类：官方文档或作者声明、公开源码静态核对、限定范围的最小执行实验、本报告提出的设计。所有来源查看日期为 2026-11-29。没有部署六个产品进行横向性能测试；唯一代码行为实验是执行 PageIndex 固定提交中的少量纯函数，验证节点编号和无标题输入。

## 2 六个代表对象提供的实际证据

### 2.1 版本与成熟度

| 对象 | 本次记录的版本或提交 | 成熟度与证据边界 |
|---|---|---|
| Obsidian | 官方桌面版记录 1.15.1，2026-11-12；帮助文档为当日滚动页面 | 已正式发行产品；核心未公开，本轮依据官方文档，未运行客户端 |
| Logseq | DB 主线 948163bf2c10；OG 文件图 273b3a9771dd；官方 docs db1d242dfb09 | DB README 仍称 beta；OG 为延续文件路线的独立仓库，不混用两者能力 |
| Outline | 发行版 v1.13.0；正文模型固定到 main d3aab08d3d77 | 已发行团队 Wiki；实现判断绑定 main 快照，不自动归入发行版 |
| Basic Memory | 发行版 v1.0.0；设计说明固定到 main c147f95acbef | 可运行的 Markdown 与 Agent 工具项目；区分本地路径与先写数据库的路径 |
| PageIndex | 源码 0.8.1，0f0d5f77932e | 可运行开源项目及云端接口；未验证 PyPI 分发及云端后台实现 |
| Karpathy LLM Wiki | gist revision ac46de1ad27f | 作者公开实践与 idea file，不是实现完整维护约束的软件 |

完整提交、固定链接与证据类别见第 11 节。版本记录依据 [S27]、[S28]、[S29]、[S30]、[S31]；不能由发行状态或宣传数字推导性能、可靠性和资料准确率。

### 2.2 Obsidian

Vault 是普通目录，正文是 Markdown 文件；官方支持外部编辑器修改，并维护可重建的 metadata cache。由此可以确认“文件为权威正文”和“结构化索引用于目录及关系”可以共存。[S01]

标题链接使用标题文字，块链接使用写入正文的显式 ID；应用管理的改名可以更新内部链接。路径、标题与稳定内容身份仍是不同概念，不能把受管理改名的能力推广到任意外部移动或删除标记。块引用是其 Markdown 扩展，其他阅读器不保证解析。[S02]

可借鉴真实文件、frontmatter 和派生索引。需要由 LivingLibrary 补足文档级不可变 ID、读取版本、派生内容依赖及工具返回规范。Obsidian 的本地 File recovery 也不是完整资料备份或跨文件事务回滚。[S03][S04]

### 2.3 Logseq

OG 文件图以 Markdown 或 Org 中的缩进块、属性和引用表达知识。固定源码显示，复制块引用前会把 UUID 保存为 id::；解析时缺少有效持久 ID 会生成新 UUID。因此，运行时每块有 ID，并不代表只靠没有 ID 的文本就能重建原引用。[S07]

当前 DB 图以 db.sqlite 保存节点，附件放在 assets；页面与块统一为节点。Markdown Mirror 是从数据库生成的单向可读输出，外部修改不回写，也不保证完整恢复数据库信息。它与 OG 文件图的“直接编辑文件”不是同一能力。[S05][S06]

可借鉴节点持久身份，但没有必要为按章节阅读而强制采用块数据库。另有一个证据边界：Mirror ADR 对同名路径的稳定分配作出设计要求，而已核对实现按当前同名节点排序生成后缀；本报告不把 ADR 全部条款当成已兑现保证。

### 2.4 Outline

固定提交的 Document 模型中，旧 Markdown text 列已弃用；content 是 ProseMirror JSON 快照，state 保存 Yjs 状态。文档身份和标题分开，urlId 不随普通标题变化重新生成。这是结构化正文、元数据、协同状态共同保存的路线。[S08]

官方提供修订历史，恢复旧内容会创建一个新版本；集合可以导出 Markdown、HTML 或 JSON，官方更推荐用 JSON 在 Outline 实例间迁移。[S09][S10]

可借鉴身份与标题分离、历史恢复和集合导航。其 Markdown 接口与导出能力不能证明服务器以真实 .md 为权威，也不能证明导出 Markdown 可以无损重建全部文档与应用状态。

### 2.5 Basic Memory

它最接近本轮需求：每笔记一个真实 Markdown，frontmatter 保存 title、type、tags、permalink，外部编辑与 Agent 工具都能参与维护。默认移动不改 permalink，但配置可以改变这一行为。同步会给没有 permalink 的笔记写入该字段，因此不是永远只读的文件索引器。[S11][S12]

1.0 的 bm_read 支持章节、行范围和输出预算，并告知返回范围及续读位置。合并的章节索引 diff 显示，note_section 保存标题路径、重复序号、行号和字节位置，而不复制正文。这提供了“整篇 Markdown + 派生章节索引”的具体实现前例。[S13][S14]

其文件导入保留原件与提取 sidecar，记录来源校验值和提取状态；人工编辑过的 sidecar 不直接覆盖。提取物也可能只是预览，不能仅凭 .md 扩展名假定内容完整。[S15]

同时，固定 main 的官方设计说明允许某些 DB-first 或云端路径先把已接受的准确 Markdown 保存到 NoteContent，再落盘。故本报告只借鉴可移植正文与派生索引，不宣称其数据库在任意时刻都可丢弃。LivingLibrary 若选择“文件成功保存后才确认写入”，这是本次建议的简化契约。[S16]

### 2.6 PageIndex

固定源码的本地 DocStore 分开保存 doc.json、tree.json、pages.json；已核对保存路径没有复制原始 PDF。结构树用于导航，页文本用于读取，不能由树或摘要替代原始证据。[S18][S19]

node_id 按树的遍历顺序重新编号。限定纯函数实验中，在“审批、归档”前插入“总则”后，原两个 ID 从 0000、0001 变为 0001、0002；没有被识别标题的普通长文本产生空树。此实验只覆盖该 Markdown 解析路径，不推广到 PDF Flash 或云端。[S20][S21]

其工具实现确有目录分页与按页读取，但没有跨调用的全局已读账本。0.8.1 的 build_outline、get_outline 为 cloud-only，公开客户端不能证明云端重建后章节身份稳定。[S22][S23]

可借鉴正文之外的阅读树与按范围取内容；文档身份、历史版本、章节持久 ID 和无标题兜底仍应由 LivingLibrary 明确。

### 2.7 Karpathy LLM Wiki

作者实践将 raw 作为保留来源，模型主要维护 wiki 中的 Markdown 页面，并用 schema、目录、日志和 Git 辅助维护。它适合作为原始资料与模型整理页分层的参考。原文没有实现来源版本校验、自动失效传播、并发合并或跨版本稳定引用；这些不能从流程约定推导出来。[S24]

## 3 原始材料与整理内容如何共存

### 3.1 权威性应按材料职责区分

“权威正文”需要回答两个问题：本系统编辑哪份内容，以及一个事实依据哪份材料。将它们合为一个标签，会使可编辑稿覆盖原件，或使模型摘要被误当作原文。

| 材料 | 保存内容与用途 | 权威范围 | 原资料变化后的处理 |
|---|---|---|---|
| 原始资料 | 原始字节、来源位置、获取时间、校验值、业务版本 | 对原件写了什么提供证据；不自动证明事实正确或仍有效 | 增加原件版本，保留被引用旧版 |
| 忠实转换稿 | 原文转为可读 Markdown，配附件和来源定位 | 默认阅读正文；内容解释服从原件，可记录人工纠错 | 生成新转换修订，不覆盖人工修改而不提示 |
| 人工原创或整理稿 | 人写的知识文档，或对资料的解释 | 原创文档可自身作为权威；解释稿需注明责任人与依据 | 保留编辑历史，检查所依赖版本 |
| 模型摘要或 Wiki 页 | 跨资料综合、摘要、主题导航及判断 | 派生知识，按审阅状态使用；不能仅凭被保存就升级为制度原文 | 依赖变更后标记待复核，核验后产生新修订 |

这是本报告的角色设计。Basic Memory 的原件与 sidecar 为前两层提供实例，LLM Wiki 为来源与综合页分层提供实践依据。[S15][S24]

不是每份资料都要机械生成四份副本。人工直接创作的 Markdown 可以只有当前正文、元数据与必要历史；PDF、Word、网页快照等外部资料通常需要原件和可读表示。摘要与主题页在确有用途时创建。原始 Markdown 入库也可直接成为正文；若插件需要补写身份或锚点而原始字节必须保留，再另存原件快照。

### 3.2 忠实转换与模型改写

忠实转换的目标是保留语义、顺序、数字、表格关系、代码及来源位置，改变的是载体和版式表示。它可能损失分页、字体、边距、合并单元格或复杂排版，也可能发生 OCR 错误。Pandoc 官方明确说明转换可能有损；Docling 的文档模型则展示了正文、表格、图片、层级及页码或坐标来源信息可分开保存。[S25][S26]

模型改写会选择、压缩、重排和解释信息，可能合并多个来源，并改变语气、适用条件和不确定性。其质量必须回查证据。即使使用视觉语言模型执行 OCR，任务仍可属于忠实转换；区别取决于输出契约和实际改动，不只取决于是否使用模型。

应分别记录三种属性：是否忠实、是否完整、是否保留全部版式。它们不能互相替代。只提取前若干页、只保留表格预览或漏掉附件时，工具必须明示 incomplete，而不是把截断稿当作全文。

### 3.3 追溯和失效所需的最少信息

整理页应同时保存文档级依赖和具体结论的证据定位。文档级 derived_from 用于找出受影响页面；正文中的来源链接定位到被引用版本、章节，必要时再到原件页码或表格行。

~~~yaml
derived_from:
  - doc_id: d_rule_new
    read_revision: r1
    section_id: s_limit
    source_id: src_rule_new
    source_revision: original-r1
review_state: reviewed
~~~

只记录 source_revision 不够。同一个 PDF 未变，人工把提取稿里的错误数字改正，模型当时读过的正文已经改变。失效判断必须比较实际输入的文档修订；若依赖另一个综合页，还要继续追踪其依赖。最小实现可在读取时比较依赖版本而得到 stale 状态，不必一开始建设自动重写队列。

资料变更后，旧结论和旧引用保留；当前页面显示待复核。重新整理不应先覆盖人的编辑。两个来源冲突时记录各自适用范围与版本关系；只有明确的替代依据才标 supersedes，文件修改时间较新不等于业务规定更有效。

## 4 基本存储形式比较

下表比较存储形式，复杂度是针对 LivingLibrary 当前需求的工程判断，不是产品性能实测。“原件与知识页分层”是可叠加到其他形式上的组织方式，不是互斥的底层格式。

| 比较项 | 普通 Markdown 与目录附件 | Markdown 加持久元数据及索引 | 结构化块或章节存储 | 原件与知识页分层 |
|---|---|---|---|---|
| 存储单位 | 每文件一文档 | 每文件或目录包一文档，索引保存结构坐标 | 文档容器与有 ID 的节点、关系 | 原始来源版本、可读稿、派生页 |
| 正文权威来源 | .md 文件 | .md 正文；元数据在 frontmatter 或旁车 | 数据库或结构化文件中的节点 | 原件是证据，整理页是可编辑结论；需标角色 |
| 元数据 | 文件名与目录；表达有限 | ID、标题、来源、标签、状态等持久保存；查询副本可在数据库 | 节点和文档字段、关系表 | 来源与实际输入版本依赖，审阅与失效状态 |
| 附件 | 相对路径普通文件 | 普通文件或对象加稳定资产引用 | 资产对象及节点引用 | 原件附件与派生图像分别保留来源 |
| 稳定引用 | 路径和标题易变；需额外协议 | 持久 doc_id，章节 ID 或版本范围 | 持久节点 ID；仍需定义复制、拆并和导入语义 | source_id、doc_id、revision 及证据定位共同使用 |
| 编辑方式 | 任意文本编辑器 | 任意编辑器，但须保留身份；旁车需成组移动 | 专用编辑器或 API；Markdown 往返要另做 | 原件增加版本，人或 Agent 修改指定可编辑层 |
| 增量更新 | 检测文件变化并重解析 | 校验值加单文档重解析；版本绑定保证读一致 | 可局部更新节点；跨节点关系仍需维护 | 来源变化使依赖页待复核，未必自动重新整理 |
| 索引重建 | 可重建标题，不能凭正文恢复未保存身份和历史 | 从正文及持久元数据重建；历史必须另保留 | 需要权威结构数据，普通导出 Markdown 通常不足 | 依赖记录和原件版本也须进入备份 |
| 迁移能力 | 正文最直接，关系语义较少 | 高，迁移正文、元数据、附件与历史 | 原生导出较完整，Markdown 导出可能失真 | 高低取决于是否导出完整依赖闭包 |
| 实现复杂度 | 起步低，身份与更新要求增加后优势缩小 | 低至中，最符合当前范围 | 中至高，增加编辑及序列化契约 | 额外增加版本与依赖管理，可按需启用 |

Obsidian、Basic Memory 证明整篇文件和结构索引可共存；Logseq DB Mirror 与 Outline 说明可导出 Markdown 不等于 Markdown 就是可外部编辑的权威正文。[S01][S06][S08][S14]

## 5 文档和章节的稳定引用

### 5.1 身份与定位分别保存

建议至少区分文档 ID、章节 ID、文档修订和读取范围。文件名、显示标题、目录位置、行号、标题序号、内容哈希均不单独承担跨更新身份。内容哈希可标识一份快照，正文一变它就变化。

~~~text
ll://demo/doc/d_manual
ll://demo/doc/d_manual#s_setup
ll://demo/doc/d_manual?rev=r1#s_setup
~~~

第一种引用指向当前文档；第二种指向当前修订中的同一逻辑章节；第三种锁定历史证据。示例 ID 为方便阅读而缩写，正式 ID 应使用不透明且不因标题改变的标识，并包含知识库作用域。

章节目录和读取响应都返回实际 read_revision。旧游标绑定旧修订；正文已变时，要么读取保留快照，要么明确返回 REVISION_CHANGED，不能将旧行号应用到新文本。

### 5.2 Markdown 中的最小持久标记

~~~markdown
---
id: d_example
title: 示例设备手册
kind: authored
status: active
tags: [设备, 入职]
---

# 示例设备手册

<!-- ll:section s_setup -->
## 启动检查

确认输入源及连接状态。
~~~

frontmatter 保存文档身份，章节前的 HTML 注释保存章节身份。普通编辑器能阅读和修改正文；渲染时通常不显示注释。ll 注释和 ll:// 是 LivingLibrary 拟议协议，不是 Markdown 通用章节引用标准，也不保证其他编辑器能点击跳转。若需要外部可点击导出，可以额外生成常规相对链接或 HTML 锚点，但保留内部 ID。

标题修改、章节移动或前方插入内容时保留 ID。复制整篇文档或章节时必须区分移动与新建，防止重复 ID。删除标记后无法仅凭相似标题可靠恢复身份；有歧义就拒绝发布该文档的新索引并报告问题，不静默指向别处。章节拆分或合并需显式记录重定向或候选，删除则返回 gone 或保留历史引用。

元数据若选择旁车保存，索引可从“正文加旁车”重建，不能声称仅凭正文重建所有身份、关系和历史。这个限制来自保存的信息量，与是否使用数据库无关。

### 5.3 无规范标题的长文档

保全全文是第一步。没有标题时返回“无原生章节目录”，并按原始页或段落范围建立机械分段，例如“第 1 至 20 段”。其引用绑定 read_revision，显式标记 origin=synthetic_range。

如果需要有意义的目录，可以让人或模型补充导航标签。自动生成标签保存在派生目录，标为 generated；未经确认不改写原文、不伪装为作者标题。模型后续调整导航树不应改变原正文与原始证据。

还需保存首标题前的前言、附注和尾部内容。只解析已识别标题而漏掉这些内容，会导致“文件存在但工具无法读全”。PageIndex 的限定实验说明标题解析路径需要单独检查无标题输入，不足以保证任意长文都能生成有效目录。[S21]

### 5.4 表格代码图片和附件

标题形成逻辑章节，段落、列表、代码块、表格和图片保留在所属章节。临时读取窗口记录它对应的章节、修订及正文范围，不另造一份独立权威正文。

简单表格可留在 Markdown 中；合并单元格和复杂表格可另保留结构化表格、HTML 或原图，工具明示当前表示。大表分页时重复表头，返回表格 ID、行范围和总行数，不能把半张表伪装成完整表。代码尽量按完整围栏块返回，必须分段时标明续读关系。

图片返回资产引用、原始说明文字与可选生成描述；生成描述应标来源和审阅状态。附件以文件名、类型及读取入口返回。文本工具列出图片并不等于模型已经查看图片。资产替换若影响被引用证据，也要保留旧资产或让文档修订绑定资产版本。

## 6 目录链接与文档关系

| 组织方式 | 解决的问题 | 建议维护者与边界 |
|---|---|---|
| 物理文件夹 | 文件移动、备份、附件相对路径及人工浏览 | 用户或插件；一份文件通常只有一个位置 |
| 标签或集合 | 同一文档属于多个主题 | 持久元数据由人或 Agent 维护，索引自动生成 |
| 文档间链接 | 某处正文引用另一份资料 | 作者维护链接；插件解析目标并检查失效 |
| 双向链接 | 看出有哪些文档依赖或提到当前资料 | 从正向链接派生，不必双份手工维护 |
| 目录页 | 汇总文档入口、排序及层级 | 可由确定性程序生成；注明自动维护范围 |
| 主题页 | 解释一个主题，综合多个来源和冲突 | 人或 Agent 编写；属于有来源依赖的正文 |

同一文档属于“设备”和“入职”时，保存一份正文并放入两个集合；不要复制文件制造两个独立权威版本。同名文档通过 ID 区分，显示时加入业务版本或所属集合。标题和 aliases 供发现与显示，不能作为唯一数据库键。

物理目录与 Bot 看到的目录不必一致。建议物理目录服务人和附件管理，Bot 目录由元数据生成。起步可以使用物理路径作为默认分组；后续加主题集合不必移动文件。若使用传统相对文件链接，受管理改名要更新链接；外部任意移动后不能保证它自动安全，需重新解析和报告失效。稳定工具引用不依赖这些路径。

自动目录页与人工主题页应分开维护，避免扫描器覆盖解释性文字。Basic Memory 的 bm wiki 已有确定性生成目录页、检测同名人工文件冲突的前例，但这不等于模型自动维护综合知识。[S17]

### 6.1 第一层索引的规模约束

保持既定行为：系统提示词列出文档名称及引用，不列内部章节。可以按集合分组，每文档一行；同一文档跨主题时，首层只出现一次并附标签，或明确记录重复展示是同一 ID。

在全部文档都必须列出的前提下，索引长度随文档数线性增长。主题页可以改善理解，却不能消除全部名称占用的空间。将全量索引换成根目录、搜索或少数主题入口，会改变已经确定的行为，必须另行产品决策。本轮不以此替换全量文档索引。

索引在增删、显示标题变化时重新生成，并以一个 catalog_version 发布一致快照。正文变化主要更新文档修订和章节索引；如文档级状态同时变化，再更新对应提示词条目。下一轮请求读取新索引，旧会话的旧引用由稳定 ID 继续解析。

## 7 三个适合 LivingLibrary 的候选方案

### 7.1 方案 A 整篇 Markdown 与持久元数据

~~~text
livinglibrary/documents/制度/资料管理制度.md
livinglibrary/documents/操作/会议室设备操作手册.md
livinglibrary/documents/主题/设备借用.md
livinglibrary/raw/src_manual/original-r1/original.pdf
livinglibrary/assets/d_manual/panel.png
livinglibrary/history/d_manual/r1.md
livinglibrary/history/d_manual/r2.md
livinglibrary/manifests/sources.json
livinglibrary/manifests/changes.jsonl
livinglibrary/cache/outline-and-catalog
~~~

这是目标结构示意；本轮推演使用可直接核对的 Markdown 和文本原件，没有假造 PDF 转换结果。当前文档正文及身份在 .md 中，原件版本、变更集合和必要资产版本是持久资料；cache 才是可删除重建的派生数据。索引可以保存在普通文件或数据库，本轮不限定实现。

优点是延续真实文件体验，外部编辑直接作用于正文；文档目录和章节索引仍可结构化。成本是补写元数据和章节标记、处理外部写入与重复 ID、保存历史。首次导入若会改文件，需明确“纳管副本”还是“原文件原地纳管”。

适合当前需求。可选主题页和 raw 分层不要求每次导入都自动生成摘要。

### 7.2 方案 B 每文档一个目录包

~~~text
livinglibrary/documents/d_example/content.md
livinglibrary/documents/d_example/document.json
livinglibrary/documents/d_example/assets/panel.png
livinglibrary/documents/d_example/originals/original-r1.pdf
livinglibrary/documents/d_example/history/r1/content.md
livinglibrary/documents/d_example/history/r1/document.json
~~~

~~~json
{
  "id": "d_example",
  "title": "示例设备手册",
  "body": "content.md",
  "kind": "extracted",
  "source": {"id": "src_example", "revision": "original-r1"},
  "tags": ["设备", "入职"]
}
~~~

正文仍然是真实 Markdown；元数据集中在 document.json，附件随包管理。章节持久标记仍建议留在正文。若连章节标记都不允许进入正文，就必须把结构映射作为权威旁车保存，并承认任意外部重写后的章节匹配可能不确定。

优点是单文档搬运和附件迁移清楚，复杂来源信息不占据文件头。代价是离开目录包单独复制 content.md 会丢身份和来源，文件列表也不如直接按标题命名自然。外部编辑正文可以同步，整个目录移动需作为一个包处理。索引从包重建，不是从正文独自重建。

此方案与方案 A 的迁移相对直接：文档和章节 ID 不变，将 frontmatter 移到 manifest，重写附件相对路径。必须同步迁移历史和旧链接。

### 7.3 方案 C 结构化文档与节点为权威

~~~json
{
  "document": {"id": "d_example", "title": "示例设备手册"},
  "nodes": [
    {"id": "s_setup", "type": "section", "title": "启动检查"},
    {"id": "b_intro", "parent": "s_setup", "type": "paragraph",
     "text": "确认输入源及连接状态。"},
    {"id": "t_panel", "parent": "s_setup", "type": "table",
     "columns": ["状态", "操作"], "rows": [["待机", "选择输入源"]]}
  ],
  "assets": [{"id": "a_panel", "path": "assets/panel.png"}]
}
~~~

权威内容在结构化存储，编辑器和工具按节点操作，Markdown 是导出或投影视图。其优势是块身份、局部操作和丰富内容类型可以直接进入数据模型；这不自动解决版本、权限或正确性。

成本是必须明确 Markdown 导入导出的损失，以及外部编辑如何回写、如何保留节点 ID。直接编辑导出文件若没有导入契约，不会更新权威数据。当前没有独立块复用或协同编辑的既定需求，故暂不建议起步采用。未来 A 转 C 时可保留文档和章节 ID，段落级 ID 则需新建与审查，不能假定无损自动迁移。

## 8 同一组材料的入库与读取推演

以下全部为虚构设计样例，供检查存储契约，不是任何产品运行输出或真实公司制度。本文包含入库结构、文档索引、章节目录、读取返回，以及改名和更新推演；附录补充含表格、代码与附件入口的读取返回和无标题长文目录。

### 8.1 五份材料在三种方案下的对应

| 材料 | 方案 A | 方案 B | 方案 C |
|---|---|---|---|
| 多章节资料管理制度 | 一份 .md，加持久章节 ID | content.md 与 document.json | 文档节点包含章节及段落 |
| 表格图片附件操作手册 | .md 表格与代码，assets 中保留文件 | 正文和资产同包 | 表格、图片、附件为类型化节点 |
| 设备借用规定 2025 版 | d_rule_old，7 天，保留历史并标被替代 | 独立包及元数据 | 独立文档实体及版本关系 |
| 设备借用规定 2026 版 | d_rule_new，14 天，明确替代旧版 | 独立包及 supersedes | 文档实体关联旧业务版本 |
| 无规范标题长记录 | 保留原文，返回绑定修订的段落分段 | 同样正文加分段索引 | 保留顺序段落节点，不凭空认定语义章节 |

三者都可以实现相同工具接口，差别在谁拥有正文、外部编辑怎样进入系统，以及重建时必须携带什么。原件与可读稿分层、版本依赖和冲突处理同样适用于三者。

业务新版本与技术修订分开：2025 版和 2026 版是两个被业务明确区分的文档，可共享 policy_family；编辑 2026 版的一个错字或条款，仍是 d_rule_new 的新 revision。不能把每次保存都生成一个无关联的新文档。

### 8.2 Bot 最先看到的文档索引

~~~text
资料管理制度                 ll://demo/doc/d_policy
会议室设备操作手册           ll://demo/doc/d_manual
设备借用规定 2025版          ll://demo/doc/d_rule_old
设备借用规定 2026版          ll://demo/doc/d_rule_new
长工作记录                   ll://demo/doc/d_log
设备借用主题页               ll://demo/doc/d_topic
~~~

这里不出现章节。可在文档条目旁补充“已被替代”或“整理页待复核”等文档级状态。原件与它的提取稿默认是同一逻辑文档的不同表示，不必在首层重复列两个入口；原件入口放在文档元数据中。独立主题页属于可读文档，启用后才加入索引。

### 8.3 展开目录

~~~json
{
  "document_ref": "ll://demo/doc/d_manual",
  "read_revision": "r1",
  "title": "会议室设备操作手册",
  "origin": "author_headings",
  "sections": [
    {
      "section_ref": "ll://demo/doc/d_manual?rev=r1#s_overview",
      "title": "设备与适用范围",
      "level": 2
    },
    {
      "section_ref": "ll://demo/doc/d_manual?rev=r1#s_setup",
      "title": "开机与投屏",
      "level": 2
    },
    {
      "section_ref": "ll://demo/doc/d_manual?rev=r1#s_shutdown",
      "title": "关闭与归还",
      "level": 2
    },
    {
      "section_ref": "ll://demo/doc/d_manual?rev=r1#s_troubleshoot",
      "title": "常见问题",
      "level": 2
    }
  ],
  "has_more": false
}
~~~

目录应保留层级与顺序，并返回稳定章节引用。父章节自身正文和全部子章节内容的范围要明确定义；例如 read_section 的 include_children 明确决定是否包含后代。目录过大时可分页，每页都绑定同一修订。

### 8.4 按需读取与未返回内容

~~~json
{
  "document_ref": "ll://demo/doc/d_manual",
  "read_revision": "r1",
  "section_ref": "ll://demo/doc/d_manual?rev=r1#s_troubleshoot",
  "title_path": [
    "会议室设备操作手册",
    "常见问题"
  ],
  "returned_range": {
    "unit": "line",
    "start": 62,
    "end": 66
  },
  "content": "## 常见问题\n\n没有画面时，确认显示屏输入为 HDMI 1，再检查信号线。没有声音时，确认面板未静音。\n\n仍未恢复时停止反复切换，记录状态灯与屏幕信息，交由设备负责人检查。\n",
  "section_complete": true,
  "has_more": false,
  "next_cursor": null,
  "unserved_section_refs": [
    "ll://demo/doc/d_manual?rev=r1#s_overview",
    "ll://demo/doc/d_manual?rev=r1#s_setup",
    "ll://demo/doc/d_manual?rev=r1#s_shutdown"
  ],
  "coverage_scope": "this_response"
}
~~~

此处从同一份样例手册 r1 完整读取“常见问题”章节；附录 A 另给出“开机与投屏”的完整返回，包含表格、代码、图片和附件入口。这些是拟议接口样例，不是第三方产品运行输出。has_more 表示本次指定范围是否截断，不等于全文已读。unserved 只表示本次响应没有提供的其他内容；如要维护会话内累计阅读进度，应另外按文档修订累计已返回范围，不称为模型已理解。再次读取已更新文档时，旧覆盖范围不能直接沿用。

临时窗口不能只返回一个无出处的字符串。至少返回文档、修订、章节或段落范围及继续入口；表格和图片列出结构或资产引用。固定大小切片只是传输范围，不改变用户看到的文档章节，也不替代原文。

### 8.5 改名和正文更新

手册从 r1 改名为“会议室设备使用指南”，路径随之调整，形成 r2。显示标题和 catalog_version 更新，d_manual 与已有章节 ID 保留。frontmatter 改名也改变文件字节，所以不能让 r1 同时代表改名前后的两个文件。

随后在手册前方新增一章形成 r3，新章节分配新 ID，原 s_setup 等章节保留。当前引用读取 r3；指定 rev=r1 或 rev=r2 的引用读取对应历史。行号会变化，但不被用作跨修订身份。

另一个更新场景将 d_rule_new 的借用上限从 14 天改为 10 天，形成其 r2。此操作在样例中被明确视为人工修改知识正文，不冒充原始发布机关更新了原件。依赖 d_rule_new@r1 的主题页保留旧结论并标 stale，待复核后产生新综合页修订。原始资料是否也发生正式更新，是另一项需要记录的事实。

## 9 维护和撤回的最小规则

### 9.1 身份与重复导入

按来源标识和原件校验值识别相同资料版本；同一来源、相同字节可复用导入结果。相同字节可能来自不同来源记录，是否合并展示由产品决定，不能仅凭哈希抹掉出处。同名文件既不一定相同，也不一定互为新旧版本。

同一逻辑文档的新技术修订保留 doc_id；已明确作为不同业务版本共存的文件使用不同 doc_id 并建立版本关系。来源身份尚不确定时保留新条目待关联，不凭文件名猜测覆盖旧稿。

复制文件导致重复 doc_id、复制章节导致重复 section_id 时，停止该冲突文档的新索引发布，保留现有可用快照。用户明确选择“复制为新文档”后再分配新身份。

### 9.2 外部编辑和索引同步

文件事件用于及时发现变化，定期或启动时扫描用于核对遗漏。对变化文档计算校验值、解析新正文、验证身份和结构，成功后切换到新修订及对应索引；解析失败不发布半成品索引。

title 以持久元数据为准。只改文件名表示移动或重命名路径，不必自动改变显示标题；插件的“改文档名”操作可以同步改 title、文件名以及匹配的 H1。这个约定避免文件名、H1 和元数据三者互相反复覆盖。

工具读取应核对当前文件修订。外部文件已变、索引尚未更新时，不能使用旧偏移读取新文件。Agent 写入应携带读取时的 expected_revision。外部编辑器通常不参与这一协议，因此条件校验和原子替换不能单独证明任意并发都无丢失；初期应明确同一文档避免同时写，或增加冲突副本保留策略。

为了使缓存真正可重建，接受写入的确认点必须落在持久正文与必要历史记录完成之后。若将数据库中的待落盘正文也视为已接受内容，该数据库就超出纯缓存的职责；不能仍宣称可以随时删除。

### 9.3 Agent 修改哪里

建议初期将 Agent 整理的目标限定为新建或更新派生页面，原始资料增加版本而不原地改写。人工授权的原文纠错作为单独操作，记录编辑者、理由和前后修订。这个默认边界能降低模型整理错误污染来源的风险，不构成对未来产品行为的硬性限制。

派生页中的结论应链接到实际读过的版本。仅写“来自某文件”不足以证明结论受该文件支持；本轮规定保存证据位置，不把引用存在视为内容已验证。

### 9.4 撤回需要保留知识页本身

原件历史不能替代知识页历史。一次模型整理若修改多个页面、关系、目录与资产，应记录 change_set，保存各自前后修订和操作者。回退通过创建新修订恢复旧内容，重新生成目录与依赖状态。

最小版本可用文件快照加变更清单；Git 也可承担历史保存，但不必成为用户编辑的前置要求。恢复较早的一轮修改时不能直接重置并抹去之后其他人的修改，应先检查当前修订并处理冲突。目录与索引可重建，历史修订、旧引用重定向、来源依赖和被引用资产不能只存在可删缓存中。

Outline 的恢复会创建新版本，为这种非破坏式历史提供产品前例；Obsidian 的设备本地恢复快照和一般操作日志不能自动等同于完整变更集合恢复。[S09][S04]

## 10 最小起步范围与后续代价

### 10.1 推荐的最小起步方案

采用方案 A，保存整篇真实 Markdown。最小持久元数据包含 doc_id、title、kind；状态、来源和依赖按实际需要添加。为可长期引用的标题持久分配章节 ID。无标题材料可先使用绑定修订的页或段落范围，不强行生成语义目录。

原件有独立证据价值时保留原始版本；已有完整可编辑 Markdown 不要求再制造一份摘要。正文和附件可由普通编辑器阅读，索引可以是文件或数据库，保持从完整持久资料重建的能力。

读取闭环包含三项职责：

1. 生成系统提示词中的文档级 catalog；名称与引用来自持久身份和当前元数据。
2. outline_document 按文档返回章节目录、修订和分页信息。
3. read_document 或 read_section 按引用读取内容，返回实际范围、修订、完整性、续读入口和附件。

必要时另提供 list_documents 用于工具侧重新列目录、read_asset 用于取得附件。具体工具名称为本报告建议，不是现有 ChatLuna API。仅实现上述结构即可支撑已确定行为，不要求先建设 Wiki 自动维护。

版本快照、重复 ID 检查、读取修订绑定和解析失败时保留旧索引，属于让引用不误指的必要约束；可扩展的自动总结、关系展示和阅读进度界面可以后置。

### 10.2 扩展的代价

| 后续能力 | 保持不变的部分 | 新增代价 |
|---|---|---|
| 标签与多主题目录 | 文档正文及 doc_id | 集合元数据、确定性目录生成 |
| 模型维护 Wiki | 来源与文档身份 | 实际输入版本依赖、审阅、失效计算与变更集合 |
| 更细的表格及段落引用 | 文档和章节 ID | 新粒度身份、拆并规则、来源映射 |
| 目录包存储 | Markdown 与现有 ID | 搬迁 manifest、历史与附件路径 |
| 协同编辑或块数据库 | 已持久的文档和章节 ID | 文本与结构往返、并发协议、外部编辑边界 |
| 更大规模第一层索引 | 当前每文档入口含义 | 若要求减少列出文档数量，须重新决定启用范围或入口行为 |

### 10.3 尚需产品决策

1. 真实 .md 是否继续作为 v2 硬约束；硬约束应指权威可编辑正文，而不是禁止索引数据库。
2. 是否允许插件向纳管文件写 frontmatter 和章节标记；若不允许，选择旁车及目录包，并接受单文件复制不携带全部身份。
3. 原件、忠实转换稿、人工整理稿和模型综合页在用户界面及 Bot 读取中如何标明角色；综合页何时可以视为经过审阅。
4. 改文件名是否同步改文档显示名；同名文档如何展示业务版本及所属集合。
5. 章节是否需要跨编辑永久引用；无标题文档是否接受版本内分段引用。
6. Agent 可修改哪些层、是否需要人工确认，以及同一文档外部编辑与 Agent 写入的并发边界。
7. 原始版本、知识页版本和资产历史保留多久；删除后旧引用返回什么。
8. 首层索引是否始终覆盖所有已启用文档；大量文档时若要缩小范围，应作为独立产品变更。

### 10.4 尚缺的证据

没有取得六个对象在同一真实资料集上的完整导入、外部编辑、重建及回滚运行结果，本报告不作准确率或吞吐量排名。真实复杂表格、图片说明与附件的转换保真度也未验证。

尚未证明 Outline 所有章节锚点在任意标题修改后稳定；PageIndex 云端节点更新逻辑未公开；Basic Memory 的设计说明与所有先写数据库路径的一致性没有端到端实测；Logseq Mirror ADR 的所有路径稳定条款不能一概视为已实现。

缺少 LivingLibrary v2 现有代码与真实目标资料，无法据此确定导入工具的错误率、外部编辑并发体验或提示词索引规模上限。当前证据足以选择文档存在形式；这些缺口应在实现对应能力时定向验证，不必扩大为本轮全面 RAG 评测。

## 11 来源与固定版本记录

全部查看于 2026-11-29。标注“官方文档”的页面可能持续更新，没有公开独立版本号时记录访问日期，不将它们伪装为锁定发行版测试。下面的固定源码链接包含完整 SHA。

### 11.1 Obsidian 和 Logseq

- S01 官方文档：[Obsidian How data is stored](https://obsidian.md/help/data-storage)。支持真实 Markdown、外部编辑及可重建 metadata cache。
- S02 官方文档：[Obsidian Internal links](https://obsidian.md/help/links)。支持标题、块 ID、改名链接更新和互操作边界。
- S03 官方文档：[Obsidian Properties](https://obsidian.md/help/properties)。支持 YAML 属性与标签。
- S04 官方文档：[Obsidian File recovery](https://obsidian.md/help/plugins/file-recovery)。支持恢复能力及非完整备份边界。
- S05 固定官方文档：[Logseq DB changes](https://github.com/logseq/docs/blob/db1d242dfb09b56013bfd8c16d55fba0788c48de/db-version-changes.md)。正文与 DB 图差异。
- S06 官方 ADR 与对应源码：[Markdown Mirror ADR](https://github.com/logseq/logseq/blob/948163bf2c105e76c128c84988cf2106b716a26a/docs/adr/0016-markdown-mirror.md)；[Mirror 实现](https://github.com/logseq/logseq/blob/948163bf2c105e76c128c84988cf2106b716a26a/src/main/frontend/worker/markdown_mirror.cljs)。区分设计声明与静态实现。
- S07 固定源码：[OG 块解析](https://github.com/logseq/og/blob/273b3a9771dde4075577117555240e4381c866d8/deps/graph-parser/src/logseq/graph_parser/block.cljs)；[OG 编辑与持久 ID](https://github.com/logseq/og/blob/273b3a9771dde4075577117555240e4381c866d8/src/main/frontend/handler/editor.cljs)。

### 11.2 Outline 和 Basic Memory

- S08 固定源码：[Outline Document.ts](https://github.com/outline/outline/blob/d3aab08d3d77cb0f2de305034921c0661565692d/server/models/Document.ts)。正文 JSON、Yjs、urlId、恢复逻辑。
- S09 官方文档：[Outline Revision history](https://docs.getoutline.com/s/guide/doc/revision-history-AiL6p22Ssq)。恢复创建新版本。
- S10 官方文档：[Outline Export](https://docs.getoutline.com/s/guide/doc/export-Da6C7HqL8M)。Markdown、HTML 与 JSON 导出边界。
- S11 官方文档：[Basic Memory Knowledge format](https://docs.basicmemory.com/concepts/knowledge-format)。真实 Markdown 与 permalink。
- S12 官方文档：[Basic Memory Configuration](https://docs.basicmemory.com/reference/configuration)。permalink 补写与移动配置。
- S13 官方 1.0 工具规格：[MCP tools reference](https://docs.basicmemory.com/reference/mcp-tools-reference)。bm_read、章节、行范围、续读与并发前置条件。
- S14 合并 PR 与实际 diff：[Section index PR 1408](https://github.com/basicmachines-co/basic-memory/pull/1408/files)。提交 adeb0c9033a4320885306adb312331111ef31c04；章节坐标与非正文副本。
- S15 官方文档：[Documents and PDFs](https://docs.basicmemory.com/concepts/documents-and-pdfs)。原文件、提取 sidecar、来源校验值与覆盖边界。
- S16 固定官方设计说明：[Basic Memory Engineering style](https://github.com/basicmachines-co/basic-memory/blob/c147f95acbef59f87e46fd5c25b61d98a150c8f7/docs/ENGINEERING_STYLE.md)。区分本地文件权威与 accepted NoteContent 尚未物化阶段；不是本轮端到端实现测试。
- S17 官方文档：[Basic Memory CLI reference](https://docs.basicmemory.com/reference/cli-reference)。确定性 Wiki 导航及人工文件冲突处理。

### 11.3 PageIndex 与 LLM Wiki

- S18 固定源码：[PageIndex local_store.py](https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/local_store.py)。JSON 落盘职责。
- S19 固定源码：[PageIndex local_api.py](https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/local_api.py)。导入 ID 和本地保存路径。
- S20 固定源码及本轮纯函数实验：[PageIndex utils.py](https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/utils.py)。write_node_id 遍历编号。
- S21 固定源码及本轮纯函数实验：[PageIndex Markdown parser](https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/page_index_md.py)。标题识别、范围及无标题输入。
- S22 固定源码：[PageIndex agent_tools.py](https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/agent_tools.py)。目录分页与本次返回页。
- S23 固定源码：[PageIndex client.py](https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/client.py)。新 outline 云端接口边界。
- S24 作者原文与实践陈述：[Karpathy LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f/ac46de1ad27f92b28ac95459c782c07f6b8c964a)。raw、wiki 与维护约定；不视为软件实现。

### 11.4 转换与版本辅助证据

- S25 官方文档：[DoclingDocument](https://docling-project.github.io/docling/concepts/docling_document/)。文档结构与 provenance。仅作转换模型辅助证据，不加入六对象排名。
- S26 官方说明：[Pandoc conversion limitations](https://www.pandoc.org/CONTRIBUTING.html)。结构与格式转换可能有损。
- S27 官方发布：[Basic Memory releases](https://github.com/basicmachines-co/basic-memory/releases)。v1.0.0 提交 c9bd187b83baba549d5cd16bacc180f8023d51c8。
- S28 官方发布：[Obsidian changelog](https://obsidian.md/changelog/)。1.15.1 公开记录。
- S29 官方发布：[Outline releases](https://github.com/outline/outline/releases)。v1.13.0 提交 f1f5fd364842916af8c4996c75ee3bed3b30aad4。
- S30 项目声明：[Logseq DB README](https://github.com/logseq/logseq/blob/948163bf2c105e76c128c84988cf2106b716a26a/README.md)。beta 与相关 alpha 状态。
- S31 官方提交：[PageIndex 0.8.1](https://github.com/VectifyAI/PageIndex/commit/0f0d5f77932e01f3704e696225ac6dbe5c338ac0)。源码版本及新增 outline 接口的版本上下文。

## 附录 A 富内容章节的完整读取返回

以下 JSON 是 LivingLibrary 的拟议接口样例。`content` 保留章节中的表格、代码和相对附件链接；`assets` 给出工具可用的稳定资产入口。图片像素和附件正文没有包含在该响应中，`content_included=false` 明确表示这一点。这里的文件路径是设计示例，不是本 Markdown 自带的附件目录。

~~~json
{
  "doc_id": "d_manual",
  "document_ref": "ll://demo/doc/d_manual?rev=r1",
  "read_revision": "r1",
  "section_ref": "ll://demo/doc/d_manual?rev=r1#s_setup",
  "section_title": "开机与投屏",
  "returned_range": {
    "unit": "line",
    "start": 29,
    "end": 52,
    "file": "docs/manuals/meeting-room-equipment-manual.md",
    "includes_heading": true
  },
  "content_format": "markdown",
  "content": "## 开机与投屏\n\n按以下顺序操作，每一步完成后再继续。\n\n| 顺序 | 操作 | 完成标志 |\n| --- | --- | --- |\n| 1 | 检查电源与信号线连接 | 接头牢固，状态灯常亮 |\n| 2 | 打开显示屏电源 | 屏幕显示待机画面 |\n| 3 | 选择 HDMI 1 输入 | 显示投屏主机画面 |\n| 4 | 将音量设为 30 | 测试音可清晰听见 |\n\n以下配置仅用于本设计样例，展示代码块的保留形态：\n\n```yaml\nroom: meeting-a\ndisplay_input: hdmi-1\naudio_volume: 30\n```\n\n![面板示意图，依次为电源、输入、音量与状态区域](../../assets/d_manual/panel.svg)\n\n[下载操作检查单](../../assets/d_manual/checklist.txt)\n\n如无法显示画面，参见“常见问题”章节。\n",
  "section_complete": true,
  "has_more": false,
  "next_cursor": null,
  "has_more_scope": "仅表示请求的 s_setup 章节是否还需要续读；false 不代表整份文档已读",
  "unserved_section_refs": [
    "ll://demo/doc/d_manual?rev=r1#s_overview",
    "ll://demo/doc/d_manual?rev=r1#s_shutdown",
    "ll://demo/doc/d_manual?rev=r1#s_troubleshoot"
  ],
  "coverage_scope": "本次响应没有返回的其他顶层章节；不是跨会话累计阅读状态",
  "assets": [
    {
      "asset_ref": "ll://demo/asset/a_panel?rev=a1",
      "path": "assets/d_manual/panel.svg",
      "media_type": "image/svg+xml",
      "alt": "面板示意图，依次为电源、输入、音量与状态区域",
      "content_included": false
    },
    {
      "asset_ref": "ll://demo/asset/a_checklist?rev=a1",
      "path": "assets/d_manual/checklist.txt",
      "media_type": "text/plain",
      "label": "操作检查单",
      "content_included": false
    }
  ]
}
~~~

## 附录 B 无规范标题长文档的目录返回

样例原文由 30 个连续段落组成，没有人为补写语义标题。下列目录将其分为五个范围；所有片段都绑定 `r1`，新修订需要重新计算。`sections=[]` 表示不存在原生章节，不能据此忽略正文。

~~~json
{
  "doc_id": "d_log",
  "document_ref": "ll://demo/doc/d_log?rev=r1",
  "structure_kind": "revision_scoped_segments",
  "sections": [],
  "segments": [
    {
      "segment_ref": "ll://demo/doc/d_log?rev=r1#seg_001",
      "label": "正文段落 1–6",
      "reference_scope": "revision_only",
      "range": {
        "unit": "line",
        "start": 17,
        "end": 27
      },
      "source_range": {
        "path": "raw/d_log/source_v1/original.txt",
        "unit": "line",
        "start": 1,
        "end": 11
      },
      "label_origin": "机械段落范围，没有模型拟写标题"
    },
    {
      "segment_ref": "ll://demo/doc/d_log?rev=r1#seg_002",
      "label": "正文段落 7–12",
      "reference_scope": "revision_only",
      "range": {
        "unit": "line",
        "start": 29,
        "end": 39
      },
      "source_range": {
        "path": "raw/d_log/source_v1/original.txt",
        "unit": "line",
        "start": 13,
        "end": 23
      },
      "label_origin": "机械段落范围，没有模型拟写标题"
    },
    {
      "segment_ref": "ll://demo/doc/d_log?rev=r1#seg_003",
      "label": "正文段落 13–18",
      "reference_scope": "revision_only",
      "range": {
        "unit": "line",
        "start": 41,
        "end": 51
      },
      "source_range": {
        "path": "raw/d_log/source_v1/original.txt",
        "unit": "line",
        "start": 25,
        "end": 35
      },
      "label_origin": "机械段落范围，没有模型拟写标题"
    },
    {
      "segment_ref": "ll://demo/doc/d_log?rev=r1#seg_004",
      "label": "正文段落 19–24",
      "reference_scope": "revision_only",
      "range": {
        "unit": "line",
        "start": 53,
        "end": 63
      },
      "source_range": {
        "path": "raw/d_log/source_v1/original.txt",
        "unit": "line",
        "start": 37,
        "end": 47
      },
      "label_origin": "机械段落范围，没有模型拟写标题"
    },
    {
      "segment_ref": "ll://demo/doc/d_log?rev=r1#seg_005",
      "label": "正文段落 25–30",
      "reference_scope": "revision_only",
      "range": {
        "unit": "line",
        "start": 65,
        "end": 75
      },
      "source_range": {
        "path": "raw/d_log/source_v1/original.txt",
        "unit": "line",
        "start": 49,
        "end": 59
      },
      "label_origin": "机械段落范围，没有模型拟写标题"
    }
  ],
  "range_basis": "当前修订文件行号；段落编号按空行分隔",
  "warning": "这些片段是按需读取的临时范围，不是用户文档中的永久章节。新修订重新分段，不承诺 seg_001 仍表示原来的内容。",
  "has_more": false,
  "next_cursor": null,
  "read_revision": "r1"
}
~~~

## 附录 C PageIndex 限定纯函数实验

实验使用固定提交 `0f0d5f77932e01f3704e696225ac6dbe5c338ac0` 中的 Markdown 解析与节点编号纯函数，没有安装或运行完整 SDK，没有调用模型，也没有测试 PDF Flash 或云端。[S20][S21]

| 输入变化 | 章节 | 变化前 node_id | 变化后 node_id |
|---|---|---|---|
| 在首部插入“总则” | 总则 | 不存在 | 0000 |
| 同上 | 审批 | 0000 | 0001 |
| 同上 | 归档 | 0001 | 0002 |
| 输入没有被识别标题的普通长文本 | 整篇 | 不适用 | 返回空树 `[]` |

结果表明，这条路径的编号是遍历位置标识，不能直接当作跨更新持久身份。无标题兜底仍需另行设计。本实验不支持对完整产品准确率、性能或云端行为作推断。

<!-- 来源快捷链接；完整记录见第 11 节。 -->

[S01]: https://obsidian.md/help/data-storage
[S02]: https://obsidian.md/help/links
[S03]: https://obsidian.md/help/properties
[S04]: https://obsidian.md/help/plugins/file-recovery
[S05]: https://github.com/logseq/docs/blob/db1d242dfb09b56013bfd8c16d55fba0788c48de/db-version-changes.md
[S06]: https://github.com/logseq/logseq/blob/948163bf2c105e76c128c84988cf2106b716a26a/docs/adr/0016-markdown-mirror.md
[S07]: https://github.com/logseq/og/blob/273b3a9771dde4075577117555240e4381c866d8/deps/graph-parser/src/logseq/graph_parser/block.cljs
[S08]: https://github.com/outline/outline/blob/d3aab08d3d77cb0f2de305034921c0661565692d/server/models/Document.ts
[S09]: https://docs.getoutline.com/s/guide/doc/revision-history-AiL6p22Ssq
[S10]: https://docs.getoutline.com/s/guide/doc/export-Da6C7HqL8M
[S11]: https://docs.basicmemory.com/concepts/knowledge-format
[S12]: https://docs.basicmemory.com/reference/configuration
[S13]: https://docs.basicmemory.com/reference/mcp-tools-reference
[S14]: https://github.com/basicmachines-co/basic-memory/pull/1408/files
[S15]: https://docs.basicmemory.com/concepts/documents-and-pdfs
[S16]: https://github.com/basicmachines-co/basic-memory/blob/c147f95acbef59f87e46fd5c25b61d98a150c8f7/docs/ENGINEERING_STYLE.md
[S17]: https://docs.basicmemory.com/reference/cli-reference
[S18]: https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/local_store.py
[S19]: https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/local_api.py
[S20]: https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/utils.py
[S21]: https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/page_index_md.py
[S22]: https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/agent_tools.py
[S23]: https://github.com/VectifyAI/PageIndex/blob/0f0d5f77932e01f3704e696225ac6dbe5c338ac0/pageindex/client.py
[S24]: https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f/ac46de1ad27f92b28ac95459c782c07f6b8c964a
[S25]: https://docling-project.github.io/docling/concepts/docling_document/
[S26]: https://www.pandoc.org/CONTRIBUTING.html
[S27]: https://github.com/basicmachines-co/basic-memory/releases
[S28]: https://obsidian.md/changelog/
[S29]: https://github.com/outline/outline/releases
[S30]: https://github.com/logseq/logseq/blob/948163bf2c105e76c128c84988cf2106b716a26a/README.md
[S31]: https://github.com/VectifyAI/PageIndex/commit/0f0d5f77932e01f3704e696225ac6dbe5c338ac0
