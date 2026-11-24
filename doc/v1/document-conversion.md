# 多格式内容导入与 Markdown 转换

更新日期：2026-11-01。
状态：已确认多格式输入与真实 Markdown 文件目标；具体转换器和格式支持范围继续讨论。

## 已确认的需求

- 用户输入包括直接发送的文本消息、Word 文档、Excel 表格等。
- 首先讨论如何将这些输入转换为真实的 `.md` 文件，再继续设计知识组织与检索。
- LLM、Embedding、Reranker 的来源继续遵守 ChatLuna 模型适配器约定。

## 候选处理流程

建议让 WebUI 上传、指令上传以及 Agent 工具提交内容共用导入流程：

```text
接收文本或文件 → 按格式解析 → 生成 Markdown 与附件 → 保存真实文件
```

转换阶段以忠实表达输入为目标，保留原有文本、结构和数据。归纳主题、合并多份资料、编写 Wiki 页面等属于后续知识整理阶段。

对于 Agent 已提交的 Markdown 正文，可以直接进入文件保存流程。是否需要统一标题、来源字段等约定，在设计文档格式时确定。

## 按输入类型讨论

| 输入 | 建议转换方式 | 需要保留或进一步明确的内容 |
| --- | --- | --- |
| 文本消息、TXT | 保留原文、段落、换行和代码，写入 Markdown | 一次上传会话中多条消息的顺序，以及合并为一个文件还是多个文件 |
| Markdown | 保存正文并处理引用的资源 | 相对路径、图片和附件是否齐全 |
| Word | 根据文档结构转换标题、正文、列表、表格和链接；提取图片 | 标题样式、脚注、表格结构；`.docx` 与旧版 `.doc` 的支持分别确认 |
| Excel、CSV | 按工作表与表格区域生成标题和表格 | 工作表名称、表头、单位、日期、数值、合并单元格和公式结果；大表是否拆分 |
| PDF、扫描件、图片 | 后续候选：文本与布局解析，或 OCR／视觉识别 | 页码、阅读顺序、表格、图片和识别结果；本轮尚未确定这类输入的支持范围 |

### Excel 的语义需要单独处理

将工作簿写成 Markdown 时，建议保留“工作表名称 → 表格标题／说明 → 表头 → 数据”的关系。一个工作簿可以生成多个 Markdown 文件，是否按工作表拆分仍待讨论。

普通 Markdown 表格可以表达行列数据。合并表头、多个独立数据区域、单位说明以及图表，需要确定对应的转换规则。公式表达式与计算结果也应区分：读取现有结果和重新计算工作簿是两种能力。

[ExcelJS 文档][exceljs] 明确说明它不会计算公式结果，结果需要另行提供。因此，采用该库解析文件时，不能将“成功读取公式”视为“已完成公式计算”。

### 图片与原始资料

建议将文档中提取的图片保存为附件，在 Markdown 中通过相对路径引用。需要视觉理解时，可通过 ChatLuna 模型适配器调用具备相应能力的模型，再决定如何附加识别文本。

建议保留上传的原文件或文本快照，用于追溯和重新转换。原件保留方式、目录布局和删除规则尚未确定。

## 已核实的工具路线

### MarkItDown：现成的多格式转换器

- [官方 README][markitdown] 将其定位为面向 LLM 和文本分析的 Python 转换工具，支持 Word、Excel、PDF、HTML 等输入，并提供按格式安装的依赖。
- [DOCX 转换源码][markitdown-docx] 接受 `.docx`，调用 Mammoth 生成 HTML，再转换为 Markdown。
- [Excel 转换源码][markitdown-xlsx] 分别支持 `.xlsx` 与 `.xls`，用 pandas 读取工作表，再以工作表名为标题，将表格转换为 Markdown。
- 查阅的普通 DOCX／Excel 转换路径未调用 LLM。图片描述和 OCR 插件属于额外能力。
- XLSX 转换器默认没有嵌入图片输出；需要接入图片处理扩展。因此“支持 XLSX”还需要结合本项目对图片、图表和复杂表格的要求判断。

适合作为通用转换候选。接入 Koishi 插件时，需要确定 Python 运行环境以及进程或服务的调用方式。

### Node.js 格式解析库组合

- [Mammoth.js][mammoth] 支持将 DOCX 的标题、列表、表格、图片等转换为 HTML。其直接生成 Markdown 的能力已被标为弃用，官方建议先生成 HTML，再使用独立库转换 Markdown。
- [ExcelJS][exceljs] 可用于读取 XLSX 的工作表、单元格、公式及结果，再由插件组织 Markdown 输出；旧版 XLS 的解析需要另行选择工具。
- HTML 到 Markdown 的转换库及表格扩展尚未选择。

这种路线便于与 Node.js 插件一起部署，同时需要自行维护不同格式的输出规则、附件处理和来源映射。

### Docling：结构化文档解析候选

- [支持格式文档][docling-formats] 列出 DOCX、XLSX、PPTX、PDF 等输入，并支持 Markdown 导出。
- 同一文档明确说明，旧版 DOC、XLS、PPT 的处理需要 LibreOffice。
- 适合继续评估复杂版面与多种文档结构；具体启用哪些处理能力、需要哪些运行依赖，需按选择的格式确认。

## 本地 ChatLuna 参考

本轮查阅了 `chatluna/packages/service-multimodal/src/plugins/read_files.ts` 的读取路径。该工具将受模型支持的文件内容送入模型上下文，并提供图像描述路径；已查看的流程没有提供通用的 Office 到 Markdown 文件转换契约。

后续接入可以参考现有模型调用与文件读取能力，文档转换的输入、输出和附件管理仍需要在 LivingLibrary 中明确。

## 当前建议与待讨论项

建议先确定转换结果需要保留的信息，再在 MarkItDown、Node.js 解析库组合和 Docling 之间选择。首轮可以用实际 Word、Excel 样本比较标题、表头、数值、图片与来源定位的保留情况。

尚未决定：

- 具体扩展名支持范围，特别是旧版 Office 格式。
- 是否接受额外 Python／LibreOffice 运行依赖或独立转换服务。
- 一次文本上传、一个工作簿与 Markdown 文件之间的对应关系。
- 图片、复杂表格和公式如何表达，以及原文件如何保存。

本轮查阅了上游文档与指定转换器源码，没有安装或运行转换器，尚无本项目样本上的转换质量结论。

## 来源

[markitdown]: https://github.com/microsoft/markitdown/blob/7482c092d9c0074a89803c9fdb63a969e7fe17fc/README.md
[markitdown-docx]: https://github.com/microsoft/markitdown/blob/7482c092d9c0074a89803c9fdb63a969e7fe17fc/packages/markitdown/src/markitdown/converters/_docx_converter.py
[markitdown-xlsx]: https://github.com/microsoft/markitdown/blob/7482c092d9c0074a89803c9fdb63a969e7fe17fc/packages/markitdown/src/markitdown/converters/_xlsx_converter.py
[mammoth]: https://github.com/mwilliamson/mammoth.js/blob/5171a9072f8b7343ab1c9ed3a15d6d372cb59b67/README.md
[exceljs]: https://github.com/exceljs/exceljs#formula-value
[docling-formats]: https://github.com/docling-project/docling/blob/26a5bcfd0812b2483338b591563fd64664f7272b/docs/usage/supported_formats.md
