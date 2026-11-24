# Agent 知识载体：Markdown 与社区实现调研

查阅日期：2026-11-01。
状态：已确认使用真实 Markdown 文件；知识组织与检索方案继续讨论。

## 问题与初步判断

讨论问题：对于 Agent，知识库的最好载体是否就是 Markdown 文档？

已确认的选择：LivingLibrary 的知识正文使用文件系统中真实的 `.md` 文件作为主存储。原始资料保存、知识组织、元数据管理和检索导航继续分别讨论。

设计涉及以下四个维度：

1. **内容表达**：正文用 Markdown，表格和实体关系是否另用结构化数据，图片与附件如何引用。
2. **知识组织**：按原始文档组织，还是由 Agent 跨资料维护主题页、实体页，或同时保留两种视图。
3. **持久化**：已确定将 Markdown 正文存为真实文件，以实际文件内容为准。
4. **访问方式**：Agent 如何发现相关知识、逐层浏览、读取证据和提交更新。

后续设计围绕这些真实文件确定检索、来源追溯、版本管理和知识更新的具体方式。

## 已查阅的社区与公开实现

以下事实来自项目 README、官方文档与公开示例。本轮没有运行这些项目或做检索效果对比，适用性判断属于本项目的设计分析。

| 参考 | 已核实的做法 | 对 LivingLibrary 的启发与取舍 |
| --- | --- | --- |
| [Karpathy LLM Wiki][llm-wiki] | 将原始资料、Agent 持续维护的 Markdown Wiki、维护约定分开；Wiki 包含主题页、实体页、交叉引用和导航。原文明确说明它是一份构想文件。 | Agent 可以持续整理跨资料知识；应保留原始证据，并处理新来源对既有页面的影响。整理结果的准确性仍需要检查。 |
| [QMD][qmd] | 对文档建立 BM25 全文索引、向量索引并进行重排，提供查询和按路径或 ID 读取文档的工具；索引存于 SQLite。 | Markdown 正文与结构化索引可以并存。搜索先定位，再按需读取正文。其本地 GGUF 模型运行方式与本项目统一使用 ChatLuna 适配器的约定不同。 |
| [OpenViking][openviking] | 用虚拟文件系统组织上下文；目录级 L0 摘要、L1 概览帮助定位，再按需读取 L2 内容；另外提供由 Agent 将资料整理为 Wiki、知识图谱等产物的流程。 | 可以将分层导航、正文和整理任务分开。摘要需要与内容更新保持一致；层级检索的收益要结合实际资料验证。 |
| [PageIndex][pageindex] | 为文档生成层级树，由 LLM 沿树检索；公开示例以 JSON 表达标题、节点 ID、页码范围和子节点。 | 长文档可以保留章节和页码导航。章节树并不要求全文变成 Markdown，也不要求同时引入向量检索。树检索的调用成本和速度需要单独评估。 |
| [LightRAG][lightrag] | 组合知识图谱与向量检索，支持原文片段检索、实体与关系检索，以及增量更新和文档删除后对受影响图谱内容的重建。 | 跨资料关系值得作为独立索引考虑；实体抽取、关系维护和来源变化会增加处理工作，不应仅因“Agentic”就默认采用完整图谱。 |
| [Docling][docling] | 文档解析使用统一的 DoclingDocument 表示，处理布局、表格、图片等结构，并提供 Markdown、HTML 和 JSON 等导出格式。 | Markdown 可以是阅读视图；复杂表格、图像和定位信息需要结构化表示或原始附件支撑。 |

### 值得注意的具体区别

- Karpathy LLM Wiki 的 `index.md` 是导航文件。作者描述的是个人使用经验，其约百份来源、数百页面的示例不能直接作为本项目容量结论。
- QMD 给 Markdown 建立索引，使用 SQLite FTS5、向量索引与文档元数据；选择 Markdown 并不意味着只靠文件遍历检索。
- OpenViking 的 [L0/L1 文档][openviking-layers] 明确说明摘要和概览属于目录级辅助文件，并非每个普通文件都拥有一套摘要。其 L2 可以是解析后的正文，因此不能据此假定原始附件一定被完整保留。
- OpenViking 的 [整理任务文档][openviking-compilation] 将 Wiki 与知识图谱列为不同输出：Wiki 使用互相链接的 Markdown 页面；图谱示例使用实体 Markdown 页面和 `relations.jsonl` 关系文件。正文与结构化关系可以组合。
- PageIndex 的 [JSON 示例][pageindex-example] 保留标题、页码范围与父子节点；其 README 区分本地与云端能力，跨整个资料库的 File System 功能被标为 Cloud-only。参考层级导航时需要区分具体实现范围。
- Docling 的“无损 JSON”指其文档表示的序列化；解析过程对原始 PDF、图片等信息的保真程度仍需独立确认。

## Markdown 适合承担的职责

- **知识正文**：主题说明、操作指南、FAQ、概念解释、案例和资料综述。
- **人与 Agent 共用的编辑格式**：标题、列表、代码块和链接可直接阅读，也可在 WebUI 渲染。
- **导航与概览**：短摘要、目录说明和页面之间的引用。
- **交换与导出格式**：导出后便于文本编辑器和笔记工具继续使用。

对复杂业务数据，结构化表示更容易保持明确语义。例如，价格明细适合带字段类型的表格，关系适合带起点、终点和类型的记录，权限与处理状态适合数据库字段。Markdown 正文可以引用或展示这些数据。

## 针对 LivingLibrary 的候选方向

### 资料与知识页分别保存

建议区分以下内容。知识正文已确定使用真实 Markdown 文件，其余内容的表示与存储继续讨论：

| 内容 | 职责 | 候选表示 |
| --- | --- | --- |
| 原始资料 | 保存上传内容，提供回溯依据 | 原文件、文本快照、附件 |
| 解析结果 | 供程序和模型读取，保留段落、表格、页码等定位信息 | Markdown 正文与按需保留的结构化解析数据 |
| 整理后的知识页 | 跨来源解释主题、组织关系、积累分析 | 真实 Markdown 文件与来源引用 |
| 管理信息与检索索引 | 管理身份、版本、归属、处理状态，帮助发现和导航 | 数据库记录、全文或向量索引、按需维护的树或关系索引 |

例如，用户上传三份介绍同一插件配置的资料后，可以保留三份原文，同时让 Agent 维护一篇配置说明，引用具体来源并标明不同版本的差异。后续新增资料时，Agent 根据来源修订说明。自动整理是否默认触发、是否需要用户确认，以及检索优先读取原文还是整理页，均尚未决定。

整理后的页面需要独立保存；重新运行模型不保证生成完全相同的内容。索引则应能从所保存的内容和管理记录重新构建。

### 已确定的正文存储

用户已明确选择真实的 `.md` 文件。文件系统中的 Markdown 内容是知识正文的依据。

建议让 WebUI、指令和 Agent 工具通过共用的文件读写流程管理知识正文。数据库与索引的职责另行设计；外部编辑器修改文件后的处理方式、文件移动和并发编辑规则仍待讨论。

### Agent 的访问契约

候选访问过程是：发现主题或搜索候选 → 查看概览 → 按需读取章节与原文 → 带来源更新知识页。

工具可以返回结构化的 ID、来源、版本、位置和 Markdown 正文。读取单位可覆盖整页与局部章节，减少为了一个细节反复读取整份长文档的需要。具体工具名称、数量和参数在后续讨论中确定。

### 本轮推荐顺序

1. 在真实 Markdown 文件的已确认选择上，继续设计原始资料保留和可追溯来源。
2. 将关键词检索、向量检索、重排与分层浏览作为可组合的候选能力，继续比较。
3. 针对明确的跨资料关系需求，再评估维护实体关系图的收益和成本。
4. LLM、Embedding、Reranker 的调用继续遵守已确认约定：来自 ChatLuna 模型适配器，具体获取方式参照 LivingMemory。

真实 Markdown 文件和模型来源已由用户确认，其余内容仍为候选建议。

## 本地相关材料

本地 `external/llm-wiki` 的 README 与 CONTEXT 描述了原始资料、Markdown Wiki、内存索引，以及 ingest/query/read/write/lint 工具的分工，可用于比较工具边界。本轮查阅了这两份说明；其运行行为尚未验证。

## 来源

GitHub 项目链接固定到本轮查阅的提交；已比对固定提交版 README 与查阅时的主分支版本一致。

[llm-wiki]: https://gist.githubusercontent.com/karpathy/442a6bf555914893e9891c11519de94f/raw/6b0cef32d73931fcab7498a7e82208e3ea41ee6f/llm-wiki.md
[qmd]: https://github.com/tobi/qmd/blob/86d2365d17fc682e491c2c53d1e4a884aee8682a/README.md
[openviking]: https://github.com/volcengine/OpenViking/blob/24bd450d602599dcf5d1cdb947a62d6700cdec97/README.md
[openviking-layers]: https://github.com/volcengine/OpenViking/blob/24bd450d602599dcf5d1cdb947a62d6700cdec97/docs/en/concepts/03-context-layers.md
[openviking-compilation]: https://github.com/volcengine/OpenViking/blob/24bd450d602599dcf5d1cdb947a62d6700cdec97/docs/en/context-compilation/01-overview.md
[pageindex]: https://github.com/VectifyAI/PageIndex/blob/2e0f4dd35aa6a24c2dedfcf54678b0b0ad323ce8/README.md
[pageindex-example]: https://github.com/VectifyAI/PageIndex/blob/2e0f4dd35aa6a24c2dedfcf54678b0b0ad323ce8/examples/results/2023-annual-report-truncated_structure.json
[lightrag]: https://github.com/HKUDS/LightRAG/blob/aaebfe1bb8d55deb6a4304d357a3bf4c92fcd40a/README.md
[docling]: https://github.com/docling-project/docling/blob/764b5d4dc22b03ea87afd4c2207f510300b27a5b/README.md
