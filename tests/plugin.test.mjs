import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import * as fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { Context, FiberState } from 'cordis'
import PromptService from '@chatluna/prompt'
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
    const preview = () => states.get('livinglibrary.prompt').get()
    assert.equal(preview().status, 'active')
    const prompt = await ctx.prompt.render()
    assert.equal(prompt.system.trim(), preview().text.trim())
    assert.match(prompt.system, /Linux 系统/)
    assert.match(prompt.system, /运维\//)
    assert.doesNotMatch(prompt.system, /部署.md|安装正文/)
    const tool = ctx.tools.list().find((tool) => tool.name === 'living_library_read')
    assert.ok(tool)
    const index = await tool.run(tool.args({ topic: 'Linux 系统', reference: '_index.md' }), {})
    assert.match(index.content, /部署.md/)
    const section = await tool.run(tool.args({ topic: 'Linux 系统', reference: './运维/部署.md#安装' }), {})
    assert.match(section.content, /安装正文/)
    await invoke('livinglibrary.renameTopic', { topic: id, name: 'Linux 运维' })
    assert.match((await ctx.prompt.render()).system, /Linux 运维/)
    assert.match(preview().text, /Linux 运维/)
    await fiber.dispose()
    assert.equal(fiber.state, FiberState.DISPOSED)
    assert.ok(!ctx.tools.list().some((tool) => tool.name === 'living_library_read'))
    assert.doesNotMatch((await ctx.prompt.render()).system, /Linux 运维/)

    await ctx.plugin(library, { dataDirectory, injectSystemPrompt: false })
    assert.deepEqual(preview(), { status: 'disabled', text: '' })
    assert.doesNotMatch((await ctx.prompt.render()).system, /living_library_read|Linux 运维/)
    const read = ctx.tools.list().find((tool) => tool.name === 'living_library_read')
    assert.match((await read.run({ topic: 'Linux 运维', reference: '_index.md' }, {})).content, /部署.md/)

})
