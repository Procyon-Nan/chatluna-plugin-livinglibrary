import type { Context } from 'cordis'
import { Schema, type InferOutput } from '@chatluna/schema'
import { agentRoutingSubject } from '@chatluna/routing'
import type { Library } from '../knowledge/library.js'

const actionFields = {
    create_collection: [],
    create_file: ['path', 'content'],
    append: ['path', 'content'],
    replace: ['path', 'old_text', 'new_text'],
    move: ['from', 'to'],
    delete_entry: ['path'],
    delete_collection: [],
} as const
type Action = keyof typeof actionFields

export const writeArgs = Schema.args({
    action: Schema.union(Object.keys(actionFields) as Action[]).required(),
    topic: Schema.string().required().description('Exact collection name, or the new name for create_collection.'),
    path: Schema.string().optional().description('Relative path for create_file, append, replace, or delete_entry. Deleting a directory removes its contents.'),
    content: Schema.string().optional().description('Markdown to create or append, including any needed newlines.'),
    old_text: Schema.string().optional().description('For replace: exact text occurring once in the document.'),
    new_text: Schema.string().optional().description('For replace: replacement text, which may be empty.'),
    from: Schema.string().optional().description('For move: current file or directory path.'),
    to: Schema.string().optional().description('For move: full destination path, including the new name.'),
})

type WriteInput = InferOutput<typeof writeArgs>
type Field = Exclude<keyof WriteInput, 'action' | 'topic'>

type ValidatedWrite = {
    [A in Action]: WriteInput & { action: A } & Record<(typeof actionFields)[A][number], string>
}[Action]

function validateAction(input: WriteInput): asserts input is ValidatedWrite {
    const fields: readonly Field[] = actionFields[input.action]
    for (const key of Object.keys(input)) {
        if (key === 'action' || key === 'topic' || fields.some((field) => field === key)) continue
        const hint = input.action === 'delete_collection' && key === 'path' ? ' Use delete_entry to delete a file or directory.' : ''
        throw new Error(`${input.action} does not accept ${key}.${hint}`)
    }
    for (const field of fields) {
        if (typeof input[field] !== 'string') throw new Error(`${input.action} requires a string argument: ${field}.`)
    }
}

async function includeCreatedCollection(ctx: Context, agent: object, id: string, topicIds: readonly string[]) {
    if (!topicIds.length) return
    const subject = agentRoutingSubject(agent) ?? {}
    const resolution = ctx.routing.resolve({
        platform: subject.platform ?? '', selfId: subject.selfId ?? '', isDirect: subject.isDirect ?? false,
        ...(subject.route !== undefined && { routeId: subject.route }),
        ...(subject.channel !== undefined && { channelId: subject.channel }),
        ...(subject.guild !== undefined && { guildId: subject.guild }),
        ...(subject.user !== undefined && { userId: subject.user }),
    })
    const ruleId = resolution.ruleIds.findLast((id) => ctx.routing.rule(id))
    const rule = ruleId && ctx.routing.rule(ruleId)
    const field = 'livinglibrary.topicIds'
    const source = resolution.sources[field]?.ruleId
    const locked = [resolution.locks?.livinglibrary, resolution.locks?.[field]].some((id) => id && id !== ruleId)
    if (!rule || locked || (source && !ctx.routing.rule(source))) {
        throw new Error('The current collection selection cannot be updated.')
    }
    await ctx.routing.patch(rule.id, 'livinglibrary', { topicIds: [...topicIds, id] }, { revision: rule.revision })
}

export async function applyWrite(
    ctx: Context,
    library: Library,
    agent: object,
    input: WriteInput,
    allowedTopics: () => readonly string[],
) {
    validateAction(input)
    const { action, topic } = input
    if (action === 'create_collection') {
        allowedTopics()
        await library.createTopic(topic, (id) => includeCreatedCollection(ctx, agent, id, allowedTopics()))
    } else {
        const resolveTopic = () => library.findReadableTopic(allowedTopics(), topic)
        const requested = resolveTopic()
        const target = () => {
            if (!requested || resolveTopic() !== requested) throw new Error('Knowledge collection not found.')
            return requested
        }
        switch (action) {
            case 'delete_collection':
                await library.deleteTopic(target)
                break
            case 'delete_entry':
                await library.remove(target, input.path)
                break
            case 'move':
                await library.move(target, input.from, input.to)
                break
            case 'create_file':
                await library.upload(target, '', [{ path: input.path, content: input.content }])
                break
            case 'append':
                await library.edit(target, input.path, (content) => content + input.content)
                break
            case 'replace': {
                const { old_text: before, new_text: after } = input
                await library.edit(target, input.path, (content) => {
                    const at = content.indexOf(before)
                    if (!before || at < 0 || at !== content.lastIndexOf(before)) {
                        throw new Error('old_text must match exactly once. Read the passage and retry.')
                    }
                    return content.slice(0, at) + after + content.slice(at + before.length)
                })
                break
            }
        }
    }
    return { action, topic }
}
