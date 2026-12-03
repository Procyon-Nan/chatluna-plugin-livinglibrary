import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Context, Disposable } from 'cordis'
import type {} from '@chatluna/agent'
import { createHostDirSource, hashText, SKILL_RANKS } from '@chatluna/skill'
import { defineTool } from '@chatluna/tool'
import type { Library } from '../knowledge/library.js'
import { settingsFor } from './routing.js'
import { applyWrite, writeArgs } from './write.js'

const skill = 'livinglibrary-maintenance'
const tool = 'living_library_write'
const readFirst = 'Read the livinglibrary-maintenance skill first: call skill({"name":"livinglibrary-maintenance"}), then retry this write.'

export function registerMaintenance(ctx: Context, library: Library) {
    const root = new URL('../../skills/', import.meta.url)
    const stamp = hashText(readFileSync(new URL(`${skill}/SKILL.md`, root)))
    const source = createHostDirSource({ id: skill, root: fileURLToPath(root), rank: SKILL_RANKS.bundled })
    const registrations = new Map<object, Disposable>()

    function remove(agent: object) {
        registrations.get(agent)?.()
        registrations.delete(agent)
    }
    function sync(agent: object) {
        const { enabled, allowWrite } = settingsFor(ctx, agent)
        if (!enabled || !allowWrite) remove(agent)
        else if (!registrations.has(agent)) registrations.set(agent, ctx.skills.addSource(source, agent))
    }
    const syncAll = () => {
        if (ctx.routing.namespace('livinglibrary')) ctx.agents.list().forEach(sync)
    }
    ctx.on('chatluna/agent-open', ({ agent }) => sync(agent))
    ctx.on('chatluna/agent-close', ({ agent }) => remove(agent))
    ctx.on('chatluna/rules-change', syncAll)
    ctx.effect(() => () => { for (const agent of registrations.keys()) remove(agent) })
    syncAll()

    function writeSettings(agent?: object) {
        if (!agent || !registrations.has(agent) || ctx.skills.isDisabled(skill, agent)) return
        const settings = settingsFor(ctx, agent)
        if (settings.enabled && settings.allowWrite) return settings
    }
    ctx.permissions.define(`tool:${tool}`, { allow: 3 })
    ctx.tools.filter({ accepts: (name, agent) => name !== tool || !!writeSettings(agent) })
    ctx.tools.define(defineTool({
        name: tool,
        description: 'Manage LivingLibrary collections and Markdown documents. Before your first write, read the livinglibrary-maintenance skill.',
        args: writeArgs,
        traits: { effect: 'write', parallel: false },
        async run(input, { agent, agentId }) {
            if (!agent) throw new Error('Knowledge base writing is disabled.')
            return applyWrite(ctx, library, agent, input, () => {
                const settings = writeSettings(agent)
                if (!settings) throw new Error('Knowledge base writing is disabled.')
                if (!agentId || ctx.agents.get(agentId) !== agent || ctx.skills.readStamp(agentId, skill, undefined) !== stamp) {
                    throw new Error(readFirst)
                }
                return settings.topicIds
            })
        },
    }))
}
