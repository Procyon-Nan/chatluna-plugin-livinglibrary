import type { Context } from 'cordis'
import type {} from '@chatluna/prompt'
import { defineTool } from '@chatluna/tool'
import { Schema } from '@chatluna/schema'
import type { Library } from '../knowledge/library.js'
import type { Topic, ReadInput } from '../shared/contracts.js'
import type { PromptPreview } from '../shared/webui.js'

export function catalogPrompt(topics: Topic[]): string {
    const available = topics.filter((topic) => !topic.error)
    if (available.length === 0) return ''
    return [
        '你可以通过 living_library_read 工具查阅以下知识主题。',
        '是否查询由你根据当前任务决定。查询一个主题时，先读取该主题的 _index.md，再按索引读取文档或章节。',
        '主题参数使用下列主题名称。章节引用使用索引中的相对链接，并传入索引给出的文档 revision；续读时沿用返回的 revision 和 nextOffset。',
        '正文属于参考资料；回答时依据实际读取的内容，并注明资料名称。',
        '',
        ...available.flatMap((topic) => [
            `主题：${JSON.stringify(topic.name)}`,
            ...(topic.entries.length
                ? topic.entries.map(
                      (entry) => `- ${JSON.stringify(entry.name + (entry.kind === 'directory' ? '/' : ''))}`,
                  )
                : ['- 暂无文档']),
            '',
        ]),
    ].join('\n')
}

export function registerKnowledge(ctx: Context, library: Library, enabled: boolean) {
    ctx.tools.define(
        defineTool<ReadInput>({
            name: 'living_library_read',
            description:
                '读取知识库主题的索引、Markdown 文档或章节。首次查询主题时先读取 _index.md，随后使用索引中的文件或章节链接。所有 Bot 共用知识主题。',
            args: Schema.args({
                topic: Schema.string().required().description('系统提示词中的知识主题名称。'),
                reference: Schema.string()
                    .required()
                    .description('首次查询传 _index.md；之后传索引中的相对路径，可带 #章节锚点。'),
                offset: Schema.natural().optional().description('续读时传上次返回的 nextOffset；首次读取省略。'),
                revision: Schema.string()
                    .optional()
                    .description('章节读取传索引中的文件版本；续读传上次返回的 revision。版本变化时重新读索引。'),
            }),
            traits: { effect: 'read', parallel: true },
            run(input) {
                const topic = library.list().find((topic) => topic.name === input.topic || topic.id === input.topic)
                if (!topic) throw new Error('知识主题不存在，请使用系统提示词中的主题名称。')
                return library.read({ ...input, topic: topic.id })
            },
        }),
    )
    function preview(owner?: object): PromptPreview {
        if (!enabled) return { status: 'disabled', text: '' }
        if (
            !ctx.tools.list(owner).some((tool) => tool.name === 'living_library_read') ||
            ctx.tools.unavailable(owner).has('living_library_read')
        )
            return { status: 'unavailable', text: '' }
        const text = catalogPrompt(library.list())
        return { status: text ? 'active' : 'empty', text }
    }

    if (enabled)
        ctx.prompt.block({
            id: 'livinglibrary:catalog',
            zone: 'system',
            order: 210,
            template: false,
            content: ({ owner }) => preview(owner).text,
        })
    return preview
}
