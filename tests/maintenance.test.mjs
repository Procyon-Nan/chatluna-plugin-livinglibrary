import assert from 'node:assert/strict'
import test from 'node:test'
import * as fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { Context } from 'cordis'
import PromptService from '@chatluna/prompt'
import PermissionsService from '@chatluna/permission'
import Routing from '@chatluna/routing'
import ToolsService from '@chatluna/tool'
import { SkillService } from '@chatluna/skill'
import * as plugin from 'chatluna-plugin-livinglibrary'
import { Library } from '../lib/knowledge/library.js'
import { applyWrite } from '../lib/integrations/write.js'

test('按对话提供管理 Skill，写入须先阅读正文，配置和会话生命周期即时生效', async (t) => {
    const ctx = new Context()
    const temp = fileURLToPath(new URL('../tmp/', import.meta.url))
    await fs.mkdir(temp, { recursive: true })
    const root = await fs.mkdtemp(join(temp, 'maintenance-'))
    t.after(async () => {
        await ctx.fiber.dispose()
        await fs.rm(root, { recursive: true, force: true })
    })
    const newAgent = (id) => ({ session: { id }, options: { location: { channel: id } }, ctx })
    const first = newAgent('first'), second = newAgent('second')
    const agents = [first, second]
    ctx.provide('agents', { list: () => agents, get: (id) => agents.find((agent) => agent.session.id === id) })
    await ctx.plugin(PromptService, {})
    await ctx.plugin(ToolsService)
    await ctx.plugin(PermissionsService, { authority: 1 })
    await ctx.plugin(Routing)
    const fiber = await ctx.plugin(plugin, { dataDirectory: root })
    const skill = 'livinglibrary-maintenance'
    const write = 'living_library_write'
    const visible = (agent) => ctx.tools.list(agent).some(({ name }) => name === write)
    const listed = async (agent) => (await ctx.skills.list(agent)).skills.some(({ name }) => name === skill)
    const actor = (authority) => ({ platform: 'test', user: `user-${authority}`, authority })
    const call = (agent, name, args, level = 3) => ctx.tools.execute({ name, agent, agentId: agent.session.id, actor: actor(level), args })
    const readSkill = (agent) => call(agent, 'skill', { name: skill })
    const create = { action: 'create_collection', topic: '资料' }
    await ctx.routing.patch('global', 'livinglibrary', { enabled: true })
    await ctx.routing.save({
        id: 'first', filter: { kind: 'scope', field: 'channel', values: ['first'] },
        values: { livinglibrary: { allowWrite: true } },
    })
    assert.equal(visible(first), false)
    ctx.provide('http', {})
    await ctx.plugin(SkillService, { bundled: false, market: false })
    assert.ok(visible(first))
    assert.ok(await listed(first))
    assert.equal(visible(second), false)
    assert.equal(await listed(second), false)
    assert.match((await call(first, write, create)).error.message, /skill\(\{"name":"livinglibrary-maintenance"\}\)/)
    assert.deepEqual(await fs.readdir(root), [])
    const read = await readSkill(first)
    assert.match(read.value.body, /living_library_search/)
    async function run(args) {
        const result = await call(first, write, { topic: '资料', ...args })
        assert.equal(result.ok, true, result.error?.message)
    }
    await run(create)
    const [id] = await fs.readdir(root)
    await run({ action: 'create_collection', topic: '内部运维' })
    const originals = await fs.readdir(root)
    await ctx.routing.patch('global', 'livinglibrary', { topicIds: [id] })
    for (const topic of ['内部运维', '不存在的知识集']) {
        const denied = await call(first, write, { action: 'delete_collection', topic })
        assert.equal(denied.error.message, 'Knowledge collection not found.')
    }
    const fixedSelection = ctx.routing.overlay({
        id: 'fixed-selection', filter: { kind: 'true' }, values: { livinglibrary: { topicIds: [id] } },
    })
    const rejected = await call(first, write, { action: 'create_collection', topic: '临时资料' })
    assert.match(rejected.error.message, /collection selection cannot be updated/)
    assert.deepEqual(await fs.readdir(root), originals)
    fixedSelection()
    const overlay = ctx.routing.overlay({ id: 'temporary', filter: { kind: 'true' }, values: {} })
    await run({ action: 'create_collection', topic: '排错笔记' })
    overlay()
    assert.equal(ctx.routing.get(first.options.location, 'livinglibrary').topicIds.length, 2)
    assert.deepEqual(ctx.routing.get(second.options.location, 'livinglibrary').topicIds, [id])
    const path = '部署/启动.md'
    await run({ action: 'create_file', topic: '排错笔记', path, content: '# 启动' })
    for (const [name, args] of [
        ['living_library_read', { topic: '排错笔记', reference: path }],
        ['living_library_search', { query: '启动' }],
    ]) {
        assert.equal((await call(first, name, args, 1)).error.code, 'PERMISSION_DENIED')
        assert.equal((await call(first, name, args, 2)).ok, true)
    }
    assert.equal((await call(first, write, { action: 'delete_collection', topic: '排错笔记' }, 2)).error.code, 'PERMISSION_DENIED')
    for (const [args, message] of [
        [{ action: 'create_collection', path }, /create_collection does not accept path/],
        [{ action: 'create_file', path }, /create_file requires a string argument: content/],
        [{ action: 'append', path, content: null }, /append requires a string argument: content/],
        [{ action: 'replace', path, old_text: '启动' }, /replace requires a string argument: new_text/],
        [{ action: 'move', from: path }, /move requires a string argument: to/],
        [{ action: 'delete_entry', path, content: '' }, /delete_entry does not accept content/],
        [{ action: 'delete_collection', path }, /delete_collection does not accept path.*Use delete_entry/],
    ]) {
        const rejected = await call(first, write, { topic: '排错笔记', ...args })
        assert.equal(rejected.ok, false)
        assert.match(rejected.error.message, message)
    }
    assert.equal((await call(first, 'living_library_read', { topic: '排错笔记', reference: path })).value.content, '# 启动')
    await run({ action: 'append', topic: '排错笔记', path, content: '\n启动步骤' })
    await run({ action: 'replace', topic: '排错笔记', path, old_text: '启动步骤', new_text: '启动说明' })
    await run({ action: 'move', topic: '排错笔记', from: '部署', to: '操作' })
    assert.equal((await call(first, 'living_library_read', { topic: '排错笔记', reference: '操作/启动.md' })).value.content, '# 启动\n启动说明')
    await run({ action: 'delete_entry', topic: '排错笔记', path: '操作' })
    await run({ action: 'delete_collection', topic: '排错笔记' })
    await ctx.routing.patch('global', 'livinglibrary', { allowWrite: true })
    assert.ok(await listed(second))
    assert.match((await call(second, write, create)).error.message, /Read the livinglibrary-maintenance skill first/)
    const borrowed = await ctx.tools.execute({ name: write, agent: second, agentId: first.session.id, actor: actor(3), args: create })
    assert.match(borrowed.error.message, /Read the livinglibrary-maintenance skill first/)
    const third = newAgent('third')
    agents.push(third)
    ctx.emit('chatluna/agent-open', { agent: third, kind: 'create' })
    assert.ok(await listed(third))
    agents.pop()
    ctx.emit('chatluna/agent-close', { agent: third })
    assert.equal(await listed(third), false)
    await ctx.routing.patch('first', 'livinglibrary', { allowWrite: false })
    assert.equal(await listed(first), false)
    assert.equal((await call(first, write, { action: 'delete_collection', topic: '资料' })).error.code, 'NOT_VISIBLE')
    assert.deepEqual(await fs.readdir(root), originals)
    await fiber.dispose()
    assert.equal(await listed(second), false)
    assert.equal(visible(second), false)
})

test('排队期间收窄知识集范围或关闭写入后，待执行的写操作使用最新权限', async (t) => {
    const temp = fileURLToPath(new URL('../tmp/', import.meta.url))
    await fs.mkdir(temp, { recursive: true })
    const root = await fs.mkdtemp(join(temp, 'queued-write-'))
    const library = new Library(root)
    t.after(async () => {
        await library.close()
        await fs.rm(root, { recursive: true, force: true })
    })
    await library.start()
    const id = await library.createTopic('原始资料')
    await library.upload(id, '', [{ path: '文档.md', content: '# 原文' }])
    const release = Promise.withResolvers()
    const head = library.createTopic('另一个知识集', () => release.promise)
    let ids = [id]
    let enabled = true
    const ctx = new Context()
    t.after(() => ctx.fiber.dispose())
    const agent = {}
    const remove = applyWrite(ctx, library, agent, { action: 'delete_collection', topic: '原始资料' }, () => ids)
    const create = applyWrite(ctx, library, agent, { action: 'create_collection', topic: '已撤权' }, () => {
        if (!enabled) throw new Error('Knowledge base writing is disabled.')
        return []
    })
    ids = ['other']
    enabled = false
    release.resolve()
    await Promise.all([
        head,
        assert.rejects(remove, /Knowledge collection not found/),
        assert.rejects(create, /writing is disabled/),
    ])
    assert.equal(await fs.readFile(join(root, id, '文档.md'), 'utf8'), '# 原文')
    assert.deepEqual((await fs.readdir(root)).sort(), library.list().map(({ id }) => id).sort())
    assert.equal(library.list().length, 2)
})
