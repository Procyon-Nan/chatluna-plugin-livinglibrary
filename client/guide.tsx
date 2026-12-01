import { Link } from 'react-router'
import { PageOutline } from './components/page-outline.js'

const chapters = [
    {
        id: 'livinglibrary-guide-import',
        title: '创建知识集并导入资料',
        body: '在「知识集」中点击「新建知识集」，例如「公司制度」。打开知识集后，点击「上传文档」可多选 Markdown 文件，旁边的下拉菜单可上传整个目录。要将资料放入已有目录，使用该目录行末的操作菜单。',
    },
    {
        id: 'livinglibrary-guide-read',
        title: '阅读、编辑与索引',
        body: (
            <>
                从左侧目录树选择文件，右侧会渲染 Markdown 正文。点击「编辑正文」修改并保存后，插件会更新知识集根目录的{' '}
                <code>_index.md</code>。在「知识集索引」可以按文件名和一、二级标题定位内容。
            </>
        ),
    },
    {
        id: 'livinglibrary-guide-bot',
        title: 'Bot 怎样查阅知识库',
        body: (
            <>
                在「对话设置 → 能力 → LivingLibrary」为目标会话开启「启用知识库功能」。默认可使用全部知识集。勾选「仅使用选定的知识集」后，选择此规则可用的知识集。Bot
                会在系统提示词中看到知识集目录，自行决定是否调用 <code>living_library_read</code> 先读知识集索引，再读取文档或章节。开关下方可预览当前规则的目录提示。
                <Link className="mt-3 block w-fit underline" to="/routing?tab=capabilities">
                    打开对话能力设置
                </Link>
            </>
        ),
    },
]

export function Guide() {
    return (
        <div className="mx-auto grid w-full max-w-5xl gap-y-7 pb-12 pt-3 @3xl:grid-cols-[minmax(0,1fr)_11rem] @3xl:gap-x-12 @3xl:pt-6">
            <header className="@3xl:col-start-1">
                <h2 className="text-3xl font-bold tracking-tight">插件使用指南</h2>
                <p className="mt-3 max-w-prose leading-7 text-muted-foreground">
                    创建知识集并导入 Markdown 文档，在对话设置中选择 Bot 可查阅的范围。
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
                        <p className="mt-5 leading-7">{body}</p>
                    </section>
                ))}
            </article>
        </div>
    )
}
