import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import * as fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { Context, FiberState } from 'cordis'
import PromptService from '@chatluna/prompt'
import Routing from '@chatluna/routing'
import ToolsService from '@chatluna/tool'
import * as library from 'chatluna-plugin-livinglibrary'

test('真实宿主提示词/工具服务与 WebUI 动作完成主题创建、上传、读取和卸载', { timeout: 10000 }, async (t) => {
    const ctx = new Context()
    const tempRoot = fileURLToPath(new URL('../tmp/', import.meta.url))
    await fs.mkdir(tempRoot, { recursive: true })
    const dataDirectory = await fs.mkdtemp(join(tempRoot, 'plugin-'))
    t.after(async () => {
        await ctx.fiber.dispose()
        assert.ok(dataDirectory.startsWith(tempRoot))
        await fs.rm(dataDirectory, { recursive: true, force: true })
    })
    await ctx.plugin(PromptService, {})
    await ctx.plugin(ToolsService)
    await ctx.plugin(Routing)
    const fiber = await ctx.plugin(library, { dataDirectory })
    assert.equal(fiber.state, FiberState.ACTIVE)

    const mounted = Promise.withResolvers()
    const actions = new Map()
    const states = new Map()
    ctx.provide('chatluna_webui', {
        config: { devMode: true },
        addEntry(files) {
            mounted.resolve(files)
        },
        action(name, options, run) {
            actions.set(name, { options, run })
        },
        state(name, options) {
            states.set(name, options)
        },
        refresh() {},
    })
    const { baseUrl, source, bundle } = await mounted.promise
    assert.ok(existsSync(new URL(source, baseUrl)))
    assert.ok(existsSync(new URL(bundle, baseUrl)))
    // requireActionLevel 使用宿主的权限服务；此测试允许已认证的管理用户。
    let permissionLevel = 0
    ctx.provide('permissions', { levelOf: async () => permissionLevel })
    const invoke = (name, input) => {
        const action = actions.get(name)
        return action.run(action.options.input(input), { user: 'owner' })
    }
    await assert.rejects(invoke('livinglibrary.createTopic', { name: 'Linux 系统' }))
    await assert.rejects(invoke('livinglibrary.search', { query: '安装' }))
    assert.deepEqual(states.get('livinglibrary.topics').get(), [])
    permissionLevel = 4
    const { id } = await invoke('livinglibrary.createTopic', { name: 'Linux 系统' })
    await invoke('livinglibrary.upload', {
        topic: id,
        folder: '',
        files: [{ path: '运维/部署.md', content: '# 部署\n\n## 安装\n安装正文' }],
        overwrite: false,
    })
    assert.equal(states.get('livinglibrary.topics').get()[0].documents, 1)
    const name = 'living_library_read'
    const args = { topic: 'Linux 系统' }
    const first = { options: { location: { channel: 'first' } } }
    const second = { options: { location: { channel: 'second' } } }
    const visible = (agent) => ctx.tools.list(agent).some((tool) => tool.name === name)
    const prompt = async (owner) => (await ctx.prompt.render({ owner })).system
    const execute = (agent, input = args) => ctx.tools.execute({ name, agent, args: input })

    assert.equal(visible(first), false)
    assert.equal((await execute(first)).error.code, 'NOT_VISIBLE')
    assert.doesNotMatch(await prompt(first), /Linux 系统/)
    await ctx.routing.save({
        id: 'first', filter: { kind: 'scope', field: 'channel', values: ['first'] },
        values: { livinglibrary: { enabled: true } },
    })
    assert.equal(visible(first), true)
    assert.equal(visible(second), false)
    const catalog = await prompt(first)
    assert.match(catalog, /living_library_\* tools/)
    assert.match(catalog, /\n- Linux 系统\n  └── 运维\//)
    assert.doesNotMatch(catalog, /部署.md|安装正文/)
    assert.doesNotMatch(await prompt(second), /Linux 系统/)
    const index = await execute(first)
    assert.equal(index.ok, true, JSON.stringify(index))
    assert.ok(!('reference' in index.value))
    assert.deepEqual((await execute(first, { ...args, reference: '' })).value, index.value)
    const reference = './运维/部署.md#安装'
    assert.ok(index.value.content.includes(`[安装](${reference})`))
    assert.ok(!('revision' in index.value))
    const section = await execute(first, { ...args, reference })
    assert.equal(section.value.reference, reference)
    assert.equal(section.value.content, '## 安装\n安装正文')

    await ctx.routing.patch('first', 'livinglibrary', { topicIds: [id] })
    const hidden = await invoke('livinglibrary.createTopic', { name: '内部运维' })
    await invoke('livinglibrary.upload', {
        topic: hidden.id, folder: '', files: [{ path: '手册.md', content: '# 运维手册' }], overwrite: false,
    })
    assert.doesNotMatch(await prompt(first), /内部运维|手册.md/)
    assert.equal((await execute(first)).ok, true)
    for (const topic of ['内部运维', hidden.id, '不存在的知识集']) {
        const result = await execute(first, { topic, reference: '手册.md' })
        assert.equal(result.ok, false)
        assert.equal(result.error.message, 'Knowledge collection not found.')
    }
    await ctx.routing.patch('first', 'livinglibrary', { topicIds: [] })
    assert.equal(visible(first), true)
    assert.match(await prompt(first), /内部运维/)
    assert.equal((await execute(first, { topic: '内部运维', reference: '手册.md' })).ok, true)

    await ctx.routing.patch('global', 'livinglibrary', { enabled: true })
    await ctx.routing.patch('first', 'livinglibrary', { enabled: false })
    assert.equal(visible(first), false)
    assert.equal(visible(second), true)
    assert.match(await prompt(second), /Linux 系统/)
    assert.doesNotMatch(await prompt(first), /Linux 系统/)
    assert.equal((await execute(second)).ok, true)
    await ctx.routing.patch('global', 'livinglibrary', { topicIds: [id] })
    const deny = ctx.tools.filter({ accepts: (tool) => tool !== name })
    assert.equal((await execute(second)).error.code, 'NOT_VISIBLE')
    assert.doesNotMatch(await prompt(second), /Linux 系统/)
    deny()
    await invoke('livinglibrary.renameTopic', { topic: id, name: 'Linux 运维' })
    assert.match(await prompt(second), /Linux 运维/)
    assert.equal((await execute(second, { ...args, topic: 'Linux 运维' })).ok, true)
    assert.doesNotMatch(await prompt(second), /内部运维/)
    await invoke('livinglibrary.deleteTopic', { topic: id })
    assert.equal(visible(second), false)
    assert.doesNotMatch(await prompt(second), /内部运维|Linux 运维/)
    await ctx.routing.patch('global', 'livinglibrary', { topicIds: [] })
    assert.equal(visible(second), true)
    assert.match(await prompt(second), /内部运维/)
    await fiber.dispose()
    assert.equal(fiber.state, FiberState.DISPOSED)
    assert.equal(visible(second), false)
    assert.doesNotMatch(await prompt(second), /内部运维/)
})
