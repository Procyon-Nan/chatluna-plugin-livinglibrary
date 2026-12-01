import type { Context } from 'cordis'
import type {} from '@chatluna/prompt'
import { defineTool } from '@chatluna/tool'
import { Schema } from '@chatluna/schema'
import type { Library } from '../knowledge/library.js'
import type { ReadInput } from '../shared/contracts.js'
import { catalogPrompt } from '../shared/catalog.js'
import { agentRoutingSubject } from '@chatluna/routing'

export function registerKnowledge(ctx: Context, library: Library) {
    const toolName = 'living_library_read'
    function topicIdsFor(agent?: object) {
        const settings = ctx.routing.get(agentRoutingSubject(agent) ?? {}, 'livinglibrary')
        if (!settings.enabled) return []
        return settings.restrictTopics ? settings.topicIds : undefined
    }
    ctx.tools.filter({
        accepts: (name, agent) => name !== toolName || library.findReadableTopic(topicIdsFor(agent)) !== undefined,
    })
    ctx.tools.define(
        defineTool<ReadInput>({
            name: toolName,
            description:
                '读取知识集的索引、Markdown 文档或章节。首次查询知识集时先读取 _index.md，随后使用索引中的文件或章节链接。',
            args: Schema.args({
                topic: Schema.string().required().description('知识集名称。'),
                reference: Schema.string()
                    .required()
                    .description('首次查询传 _index.md；之后传索引中的相对路径，可带 #章节锚点。'),
                offset: Schema.natural().optional().description('续读时传上次返回的 nextOffset；首次读取省略。'),
                revision: Schema.string()
                    .optional()
                    .description('章节读取传索引中的文件版本；续读传上次返回的 revision。版本变化时重新读索引。'),
            }),
            traits: { effect: 'read', parallel: true },
            run(input, call) {
                const topic = library.findReadableTopic(topicIdsFor(call.agent), input.topic)
                if (!topic) throw new Error('知识集不存在。')
                return library.read({ ...input, topic })
            },
        }),
    )
    ctx.prompt.block({
        id: 'livinglibrary:catalog',
        zone: 'system',
        order: 210,
        template: false,
        content: ({ owner }) => {
            const visible = ctx.tools.list(owner).some((tool) => tool.name === toolName)
            if (!visible || ctx.tools.unavailable(owner).has(toolName)) return ''
            return catalogPrompt(library.list(), topicIdsFor(owner))
        },
    })
}
