import type { Context } from 'cordis'
import { agentRoutingSubject } from '@chatluna/routing'
import { Schema, type InferOutput } from '@chatluna/schema'

export const Settings = Schema.object({
    enabled: Schema.boolean()
        .default(false)
        .label('启用知识库功能')
        .description('允许读取知识库，并在系统提示词中列出可用知识集及其根目录条目。'),
    topicIds: Schema.array(Schema.string()).default([]).label('可用的知识集，未选择时全部可用'),
    allowWrite: Schema.boolean().default(false).label('允许修改知识库内容'),
}).label('LivingLibrary')

declare module '@chatluna/routing' {
    interface RuleValueMap {
        livinglibrary: InferOutput<typeof Settings>
    }
}

export function registerSettings(ctx: Context) {
    ctx.routing.define('livinglibrary', {
        schema: Settings,
        ui: { tab: 'rules.capabilities', order: 33 },
        version: 2,
    })
}

export function settingsFor(ctx: Context, agent?: object) {
    return ctx.routing.get(agentRoutingSubject(agent) ?? {}, 'livinglibrary')
}
