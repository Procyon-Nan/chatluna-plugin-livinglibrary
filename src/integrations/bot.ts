import type { Context } from 'cordis'
import type {} from '@chatluna/prompt'
import { defineTool } from '@chatluna/tool'
import { Schema } from '@chatluna/schema'
import type { Library } from '../knowledge/library.js'
import type { ReadInput } from '../shared/contracts.js'
import { catalogPrompt } from '../shared/catalog.js'
import { agentRoutingSubject } from '@chatluna/routing'

const READ_TOOL_NAME = 'living_library_read'
const SEARCH_TOOL_NAME = 'living_library_search'
const knowledgeTools = new Set([READ_TOOL_NAME, SEARCH_TOOL_NAME])

export function registerKnowledge(ctx: Context, library: Library) {
    const settingsFor = (agent?: object) => ctx.routing.get(agentRoutingSubject(agent) ?? {}, 'livinglibrary')
    function readableTopic(agent?: object, reference?: string) {
        const { enabled, topicIds } = settingsFor(agent)
        return enabled ? library.findReadableTopic(topicIds, reference) : undefined
    }
    ctx.tools.filter({
        accepts: (name, agent) => !knowledgeTools.has(name) || readableTopic(agent) !== undefined,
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
    ctx.tools.define(
        defineTool<{ query: string; topic?: string | undefined }>({
            name: SEARCH_TOOL_NAME,
            description: 'Find a keyword in collection names, directory names, filenames, and Markdown text. Pass a file match’s topic and reference to living_library_read to read it. Returns up to 50 matches and the total count; narrow the query for more specific results.',
            args: Schema.args({
                query: Schema.string().required().description('Case-insensitive literal text to find.'),
                topic: Schema.string().optional().description('Exact collection name. Omit to search all available collections.'),
            }),
            traits: { effect: 'read', parallel: true },
            run({ query, topic }, call) {
                const { enabled, topicIds } = settingsFor(call.agent)
                if (!enabled) throw new Error('Knowledge collection not found.')
                return library.searchReadable(query, topicIds, topic)
            },
        }),
    )
    ctx.prompt.block({
        id: 'livinglibrary:catalog',
        zone: 'system',
        order: 210,
        template: false,
        content: ({ owner }) => {
            const unavailable = ctx.tools.unavailable(owner)
            if (!ctx.tools.list(owner).some(({ name }) => knowledgeTools.has(name) && !unavailable.has(name))) return ''
            return catalogPrompt(library.list(), settingsFor(owner).topicIds)
        },
    })
}
