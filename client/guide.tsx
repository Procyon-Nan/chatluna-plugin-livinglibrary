import { Link } from 'react-router'
import { PageOutline } from './components/page-outline.js'

const chapters = [
    {
        id: 'livinglibrary-guide-import',
        title: '创建知识集并导入资料',
        body: (
            <ol className="list-decimal space-y-2 pl-5">
                <li>在「知识集」页点击「新建知识集」，按资料的共同用途命名，例如「ChatLuna v2 使用手册」。也可以直接打开已有知识集。</li>
                <li>准备 UTF-8 编码的 Markdown（.md）文件。已有 Word、PDF 或网页资料时，可先把需要的正文复制到文本编辑器，检查标题和段落，再保存为 .md 文件。</li>
                <li>点击「上传文档」可多选文件，直接放在知识集根目录。已有分类目录时，在旁边的下拉菜单选择「上传目录」即可保留层级，所选目录内的文件须全部为 .md。要导入到知识集的某个子目录，请从该目录行末的菜单上传。</li>
                <li>核对保存位置和文件清单。如需更新已有文件，先勾选「覆盖同名文档」，再点击「开始导入」。</li>
            </ol>
        ),
    },
    {
        id: 'livinglibrary-guide-markdown',
        title: '编写方便查阅的 Markdown',
        body: (
            <>
                <p>只有正文的文件也能导入，Bot 可以按文件名读取全文。编写较长的资料时，文件名点明内容，用一级标题（#）标出主题，再用二级标题（##）写出读者要找的事项。</p>
                <figure>
                    <figcaption className="mb-2 text-sm font-medium">示例文件 · 对话预设.md</figcaption>
                    <pre className="whitespace-pre-wrap rounded-md bg-muted p-4 text-sm leading-6"><code>{`# ChatLuna v2 对话预设

## 新建对话预设
在 ChatLuna 管理界面打开「预设」，点击「新建」。填写预设 ID（例如 garden-guide），格式选择「对话（Markdown）」，然后点击「创建」。

## 导入已有预设
如果手头已有 Markdown 格式的对话预设，在 ChatLuna 管理界面的「预设」页点击「导入」，选择对应的 .md 文件。`}</code></pre>
                </figure>
                <p>用户问「朋友发给我的对话预设怎么导入」时，Bot 可以直接查阅「导入已有预设」。这一节写全了文件格式、操作入口和步骤，单独阅读也能照着做。</p>
            </>
        ),
    },
    {
        id: 'livinglibrary-guide-read',
        title: '阅读、编辑与索引',
        body: (
            <>
                <p>导入后，打开「知识集索引」，文件名下会列出一、二级标题。点击标题可跳到对应正文。三级及更深的标题保留在正文中。</p>
                <p>如果索引里只看到文件名，打开文件并点击「编辑正文」，在要单独查阅的段落前加上标题，例如 <code>## 导入已有预设</code>。保存后索引会自动更新。</p>
            </>
        ),
    },
    {
        id: 'livinglibrary-guide-bot',
        title: 'Bot 怎样查阅知识库',
        body: (
            <>
                在「对话设置 → 能力 → LivingLibrary」开启知识库功能，选择 Bot 可用的知识集。留空时全部可见，包括以后新增的知识集。Bot
                会在系统提示词中看到知识集目录。Bot 可以用 <code>living_library_search</code> 按关键词查找资料，再用 <code>living_library_read</code> 阅读命中的文档，也可以直接查阅指定知识集的索引、文档或章节。在「插件配置」可预览全部可用知识集的系统提示词。
                <p className="mt-3">如需让 Bot 整理资料，打开「允许修改知识库内容」。Bot 首次写入前会阅读管理规范。新建的知识集会加入当前对话设置的可见范围；删除目录或知识集会一并删除其中的文档。</p>
                <Link className="mt-3 block w-fit underline" to="/routing?tab=capabilities">
                    打开对话能力设置
                </Link>
            </>
        ),
    },
]

export function Guide() {
    return (
        <div className="mx-auto grid w-full max-w-5xl gap-y-7 pb-12 pt-3 @3xl:grid-cols-[minmax(0,1fr)_11rem] @3xl:grid-rows-[auto_1fr] @3xl:gap-x-12 @3xl:pt-6">
            <header className="@3xl:col-start-1">
                <h2 className="text-3xl font-bold tracking-tight">插件使用指南</h2>
                <p className="mt-3 max-w-prose leading-7 text-muted-foreground">
                    从一份已有的资料开始，导入后用知识集索引检查 Bot 可以按哪些章节查阅。
                </p>
            </header>
            <PageOutline items={chapters} />
            <article className="min-w-0 space-y-9 @3xl:col-start-1">
                {chapters.map(({ id, title, body }) => (
                    <section key={id} className="border-t border-border pt-6">
                        <h3
                            id={id}
                            tabIndex={-1}
                            className="scroll-mt-[calc(var(--page-header-height)+1rem)] text-xl font-semibold tracking-tight"
                        >
                            {title}
                        </h3>
                        <div className="mt-5 space-y-3 leading-7">{body}</div>
                    </section>
                ))}
            </article>
        </div>
    )
}
