import type { Context } from 'cordis'
import type {} from '@chatluna/prompt'
import { defineTool } from '@chatluna/tool'
import { Schema } from '@chatluna/schema'
import type { Library } from '../knowledge/library.js'
import type { ReadInput } from '../shared/contracts.js'
import { catalogPrompt } from '../shared/catalog.js'
import { agentRoutingSubject } from '@chatluna/routing'

const READ_TOOL_NAME = 'living_library_read'

export function registerKnowledge(ctx: Context, library: Library) {
    const settingsFor = (agent?: object) => ctx.routing.get(agentRoutingSubject(agent) ?? {}, 'livinglibrary')
    function readableTopic(agent?: object, reference?: string) {
        const { enabled, topicIds } = settingsFor(agent)
        return enabled ? library.findReadableTopic(topicIds, reference) : undefined
    }
    ctx.tools.filter({
        accepts: (name, agent) => name !== READ_TOOL_NAME || readableTopic(agent) !== undefined,
    })
    ctx.tools.define(
        defineTool<ReadInput>({
            name: READ_TOOL_NAME,
            description: 'Read a LivingLibrary knowledge collection. Pass only the collection name to browse its index, then follow a link to the Markdown document or section you need.',
            args: Schema.args({
                topic: Schema.string().required().description('Exact collection name as listed in the LivingLibrary guide.'),
                reference: Schema.string()
                    .optional()
                    .description('For a document or section, copy its relative link target from the collection index, including any #anchor.'),
                offset: Schema.natural()
                    .optional()
                    .description('Omit on the first read. To continue, keep topic and reference unchanged and pass the previous nextOffset. A null nextOffset marks the end.'),
            }),
            traits: { effect: 'read', parallel: true },
            run(input, call) {
                const topic = readableTopic(call.agent, input.topic)
                if (!topic) throw new Error('Knowledge collection not found.')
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
            const visible = ctx.tools.list(owner).some((tool) => tool.name === READ_TOOL_NAME)
            if (!visible || ctx.tools.unavailable(owner).has(READ_TOOL_NAME)) return ''
            return catalogPrompt(library.list(), settingsFor(owner).topicIds)
        },
    })
}
