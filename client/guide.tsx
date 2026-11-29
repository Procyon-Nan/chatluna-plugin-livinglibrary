import { Button } from '@chatluna/ui-kit'

const chapters = [
    {
        id: 'import',
        title: '创建主题并导入资料',
        body: '在「知识主题」中点击「新建主题」，例如「公司制度」。打开主题后，点击「上传文档」可多选 Markdown 文件，旁边的下拉菜单可上传整个目录。要将资料放入已有目录，使用该目录行末的操作菜单。',
    },
    {
        id: 'read',
        title: '阅读、编辑与索引',
        body: (
            <>
                从左侧目录树选择文件，右侧会渲染 Markdown 正文。点击「编辑正文」修改并保存后，插件会更新主题根目录的{' '}
                <code>_index.md</code>。在「主题索引」可以按文件名和一、二级标题定位内容。
            </>
        ),
    },
    {
        id: 'bot',
        title: 'Bot 怎样查阅知识库',
        body: (
            <>
                所有 Bot 共用知识主题。默认情况下，Bot 会在系统提示词中看到主题名称和根目录的文件、目录名。Bot
                自行决定是否调用 <code>living_library_read</code>，先读取主题索引，再按需读取文档或章节。
            </>
        ),
    },
]

export function Guide({ openSettings }: { openSettings(): void }) {
    function goToChapter(id: string) {
        const heading = document.getElementById(`livinglibrary-guide-${id}`)
        heading?.focus({ preventScroll: true })
        heading?.scrollIntoView({ block: 'start' })
    }

    return (
        <div className="@container w-full">
            <div className="mx-auto grid max-w-5xl gap-y-7 pb-12 pt-3 @3xl:grid-cols-[minmax(0,1fr)_11rem] @3xl:gap-x-12 @3xl:pt-6">
                <header className="@3xl:col-start-1">
                    <h2 className="text-3xl font-bold tracking-tight">插件使用指南</h2>
                    <p className="mt-3 max-w-prose leading-7 text-muted-foreground">
                        将 Markdown 资料按主题导入知识库，供所有 Bot 按需查阅。
                    </p>
                </header>
                <nav
                    aria-label="本页目录"
                    className="border-l border-border pl-4 @3xl:sticky @3xl:top-[calc(var(--page-header-height)+1rem)] @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1 @3xl:self-start"
                >
                    <p className="mb-2 text-sm font-semibold">本页目录</p>
                    <ul className="flex flex-wrap gap-x-4 gap-y-1 @3xl:flex-col">
                        {chapters.map(({ id, title }) => (
                            <li key={id}>
                                <button
                                    type="button"
                                    className="block py-1 text-left text-sm text-muted-foreground hover:text-foreground hover:underline"
                                    onClick={() => goToChapter(id)}
                                >
                                    {title}
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>
                <article className="min-w-0 space-y-9 @3xl:col-start-1">
                    {chapters.map(({ id, title, body }) => (
                        <section key={id} className="border-t border-border pt-6">
                            <h3
                                id={`livinglibrary-guide-${id}`}
                                tabIndex={-1}
                                className="scroll-mt-[calc(var(--page-header-height)+1rem)] text-xl font-semibold tracking-tight"
                            >
                                {title}
                            </h3>
                            <p className="mt-5 leading-7">{body}</p>
                            {id === 'bot' && (
                                <>
                                    <p className="mt-2 leading-7">
                                        在「插件配置」的「注入系统提示词」开关下方可查看当前生效的原文。关闭并保存后，Bot
                                        仍可调用读取工具。
                                    </p>
                                    <Button variant="outline" className="mt-3" onClick={openSettings}>
                                        打开插件配置
                                    </Button>
                                </>
                            )}
                        </section>
                    ))}
                </article>
            </div>
        </div>
    )
}
