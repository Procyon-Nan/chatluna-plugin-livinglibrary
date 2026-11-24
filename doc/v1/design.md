# LivingLibrary 设计草稿

状态：讨论中，分别记录已确认需求、候选方案与研究依据。
更新日期：2026-11-01。

## 当前阶段与设计依据

- 当前阶段只讨论项目设计、产出方案文档，不修改源码。
- 按用户说明，ChatLuna 目前没有知识库插件，以此作为本项目的设计前提。
- LivingLibrary 是 Koishi 下的插件，设计与开发参考本地 Koishi 文档：`C:\Users\31899\dev\koishi-docs\en-US`。
- 相关插件源码位于 `C:\Users\31899\dev\koishi-dev\external`。
- 按用户的节奏逐步讨论，先记录已确认的需求，再展开对应设计。
- 后续讨论中主动提出不同实现方式，并参考社区与公开的新方案；候选建议与已确认需求分别记录。

## 知识录入

插件提供以下三种知识录入方式。

### WebUI 手动上传

用户可以通过 WebUI 手动上传文件，将内容加入知识库。

### 指令上传

用户可以通过指令开始一次知识上传，在开始和结束指令之间发送知识内容或文件。

用户给出的交互示例：

```text
用户：livinglibrary add start
bot：已开始知识上传，请发送知识内容/文件

……用户发送知识内容或文件……

用户：livinglibrary add finish
bot：知识上传成功！
```

### Agent 工具录入

Bot 可以直接调用插件提供的 Agent 工具，以 Agentic 方式丰富知识库。

## 内容导入与转换

已确认用户输入包括直接文本消息、Word 文档、Excel 表格等。首先讨论将这些输入转换为真实 Markdown 文件的方式。

已整理 [多格式内容导入与 Markdown 转换](document-conversion.md)，记录不同格式的转换要点，以及 MarkItDown、Node.js 格式解析库组合、Docling 三类候选路线。具体格式范围、转换器、附件处理和部署方式尚未确定。

## 模型来源

插件使用的 LLM、Embedding、Reranker 均来自 ChatLuna 的模型适配器。

模型的获取方式参照 `chatluna-livingmemory` 的现有实现，在讨论具体接口时查阅其源码。

## WebUI 管理

参照 LivingMemory，提供完整的 WebUI，方便用户管理知识库。文件上传是其中一项已确认功能。

具体管理功能、知识组织方式与处理流程随后续讨论补充。

## 知识载体

已确认：知识正文使用文件系统中真实的 `.md` 文件作为主存储，以实际文件内容为准。

已整理 [Markdown 与社区实现调研](knowledge-representation-research.md)，比较 Karpathy LLM Wiki、QMD、OpenViking、PageIndex、LightRAG 与 Docling。

后续围绕真实 Markdown 文件讨论目录组织、原始资料保存、来源管理、编辑流程和检索导航。是否自动维护 Wiki、具体使用哪些检索方式，以及外部编辑后的同步行为，均尚未确定。
