import assert from 'node:assert/strict'
import test from 'node:test'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Library } from '../lib/knowledge/library.js'
import { createTopic as createTopicFiles, validatePath } from '../lib/knowledge/files.js'
import { catalogPrompt } from '../lib/shared/catalog.js'

const tempRoot = fileURLToPath(new URL('../tmp/', import.meta.url))

async function fixture(t) {
    await fs.mkdir(tempRoot, { recursive: true })
    const root = await fs.mkdtemp(join(tempRoot, 'library-'))
    const errors = []
    const library = new Library(root, (error) => errors.push(error))
    await library.start()
    t.after(async () => {
        await library.close()
        assert.ok(root.startsWith(tempRoot))
        await fs.rm(root, { recursive: true, force: true })
    })
    return { library, root, errors }
}

test('多文件、多层目录的上传、主题索引、按章节读取和首层提示词形成闭环', async (t) => {
    const { library, root } = await fixture(t)
    const id = await library.createTopic('Linux 系统')
    await library.upload(id, '', [
        { path: '入门.md', content: '前言\n\n# 基础\n根正文\n\n## 基础\n子节正文\n\n## 环境\n环境正文' },
        {
            path: '运维/服务/Nginx/部署.md',
            content: '# 部署\n\n## 安装\n安装说明\n\n### 细节\n完整细节\n\n## 配置\n配置说明',
        },
        { path: '备注.md', content: '没有标题的完整正文。' },
    ])
    const topic = library.list()[0]
    const index = library.read({ topic: id })
    assert.equal(topic.documents, 3)
    assert.ok(!('index' in topic))
    assert.match(index.content, /运维\//)
    assert.match(index.content, /Nginx\//)
    assert.match(index.content, /安装/)
    assert.doesNotMatch(index.content, /细节/)
    assert.equal(await fs.readFile(join(root, id, '_index.md'), 'utf8'), index.content)
    assert.equal(await fs.readFile(join(root, id, '备注.md'), 'utf8'), '没有标题的完整正文。')
    const prompt = catalogPrompt(library.list())
    assert.match(prompt, /Linux 系统/)
    assert.match(prompt, /入门.md/)
    assert.match(prompt, /运维\//)
    assert.doesNotMatch(prompt, /Nginx|部署.md|环境正文/)
    const read = library.read({ topic: id, reference: './%E8%BF%90%E7%BB%B4/服务/Nginx/部署.md#安装' })
    assert.match(read.content, /安装说明/)
    assert.match(read.content, /完整细节/)
    assert.doesNotMatch(read.content, /配置说明/)
    assert.match(library.read({ topic: id, reference: '入门.md#基础' }).content, /根正文/)
    assert.ok(index.content.includes('[基础](./入门.md#基础-1)'))
    assert.equal(library.read({ topic: id, reference: './入门.md#基础-1' }).content.trim(), '## 基础\n子节正文')
    assert.equal(library.read({ topic: id, reference: '备注.md' }).content, '没有标题的完整正文。')
})

test('移动、重命名、编辑、删除和重启均更新同一主题，拒绝覆盖与过期编辑', async (t) => {
    const { library, root } = await fixture(t)
    const id = await library.createTopic('主题')
    await library.upload(id, '', [{ path: '文档.md', content: '# 旧标题\n正文' }])
    await assert.rejects(library.upload(id, '', [{ path: '文档.md', content: '覆盖' }]), /已存在/)
    assert.match(library.read({ topic: id, reference: '文档.md' }).content, /旧标题/)
    const revision = library.document(id, '文档.md').revision
    await library.save(id, '文档.md', '# 新标题\n更新', revision)
    await assert.rejects(library.save(id, '文档.md', '旧编辑', revision), /变化/)
    assert.match(library.read({ topic: id }).content, /新标题/)
    await library.mkdir(id, '资料/内部')
    await library.move(id, '文档.md', '资料/内部/改名.md')
    await library.renameTopic(id, '新主题')
    assert.equal(library.list()[0].id, id)
    assert.match(library.read({ topic: id }).content, /改名.md/)
    await library.close()
    const restarted = new Library(root)
    await restarted.start()
    t.after(() => restarted.close())
    assert.equal(restarted.list()[0].name, '新主题')
    assert.equal(restarted.list()[0].documents, 1)
    await restarted.remove(id, '资料')
    await assert.rejects(restarted.upload(id, '资料', [{ path: '新文档.md', content: '内容' }]), /目标目录/)
    await assert.rejects(restarted.mkdir(id, '子目录', '资料'), /目标目录/)
    assert.deepEqual(restarted.list()[0].entries, [])
    assert.equal(restarted.list()[0].documents, 0)
    await restarted.deleteTopic(id)
    assert.deepEqual(restarted.list(), [])
})

test('仅凭知识集和偏移量续读完整索引', async (t) => {
    const { library, root } = await fixture(t)
    const id = await library.createTopic('长索引')
    const headings = Array.from({ length: 400 }, (_, i) => `## 索引条目 ${i}`).join('\n\n')
    await library.upload(id, '', [{ path: '条目.md', content: headings }])
    let page = library.read({ topic: id })
    assert.ok(page.nextOffset > 0)
    let content = page.content
    while (page.nextOffset !== null) {
        page = library.read({ topic: id, offset: page.nextOffset })
        assert.ok(!('reference' in page))
        content += page.content
    }
    assert.equal(content, await fs.readFile(join(root, id, '_index.md'), 'utf8'))
})

test('按偏移量续读完整章节，文档修改后读取最新内容', async (t) => {
    const { library } = await fixture(t)
    const id = await library.createTopic('长文')
    const source = '# 长文\n' + '内容😀'.repeat(7000)
    await library.upload(id, '', [{ path: '长文.md', content: source }])
    let result = library.read({ topic: id, reference: '长文.md#长文' })
    let text = result.content
    const nextOffset = result.nextOffset
    assert.ok(nextOffset > 0)
    assert.ok(!('revision' in result))
    while (result.nextOffset !== null) {
        result = library.read({ topic: id, reference: '长文.md#长文', offset: result.nextOffset })
        text += result.content
    }
    assert.equal(text, source)
    const updated = source.slice(0, nextOffset) + '新的结尾'
    await library.save(id, '长文.md', updated, library.document(id, '长文.md').revision)
    assert.equal(library.read({ topic: id, reference: '长文.md#长文', offset: nextOffset }).content, '新的结尾')
})

test('拒绝越界、保留文件、符号链接和批次内重复目标', async (t) => {
    const { library, root } = await fixture(t)
    const id = await library.createTopic('边界')
    for (const path of ['../outside.md', '/absolute.md', 'a/../b.md', 'a\\b.md', 'a//b.md', 'C:/x.md', '_index.md']) {
        assert.throws(() => validatePath(path))
    }
    await assert.rejects(
        library.upload(id, '', [
            { path: 'a.md', content: '一' },
            { path: 'A.md', content: '二' },
        ]),
        /同名路径/,
    )
    assert.equal(library.list()[0].documents, 0)
    const outside = join(root, 'outside')
    await fs.mkdir(outside)
    await fs.writeFile(join(outside, 'secret.md'), '外部文件')
    await fs.symlink(outside, join(root, id, 'link'), 'junction')
    await assert.rejects(library.upload(id, 'link', [{ path: 'secret.md', content: '覆盖外部' }], true), /符号链接/)
    assert.equal(await fs.readFile(join(outside, 'secret.md'), 'utf8'), '外部文件')
    assert.equal(catalogPrompt(library.list()), '')
    const startupErrors = []
    const restarted = new Library(root, (error) => startupErrors.push(error))
    await restarted.start()
    assert.match(restarted.list()[0].error, /符号链接/)
    assert.equal(startupErrors.length, 1)
    await restarted.close()
    await fs.unlink(join(root, id, 'link'))
    await library.reindex(id)
    assert.equal(library.list()[0].error, null)
})

test('外部编辑后自动更新索引，无需在模型请求中扫描文件', { timeout: 5000 }, async (t) => {
    const { library, root, errors } = await fixture(t)
    const id = await library.createTopic('监听')
    await library.upload(id, '', [{ path: 'a.md', content: '# 原标题' }])
    const updated = Promise.withResolvers()
    const stop = library.subscribe(() => {
        if (library.read({ topic: id }).content.includes('更新标题')) updated.resolve()
    })
    t.after(stop)
    await fs.writeFile(join(root, id, 'a.md'), '# 更新标题\n新正文')
    await updated.promise
    assert.match(library.read({ topic: id, reference: 'a.md#更新标题' }).content, /新正文/)
    assert.deepEqual(errors, [])
})

test('损坏或缺失元数据按主题隔离，修复后可以重建或重新命名', async (t) => {
    const { library, root } = await fixture(t)
    const healthy = await library.createTopic('正常主题')
    await library.upload(healthy, '', [{ path: 'a.md', content: '# 正常正文' }])
    const broken = []
    for (const name of ['JSON 损坏', '名称无效', '元数据缺失']) broken.push(await library.createTopic(name))
    await library.close()
    await fs.writeFile(join(root, broken[0], '.topic.json'), '{broken')
    await fs.writeFile(join(root, broken[1], '.topic.json'), '{"name":123}')
    await fs.unlink(join(root, broken[2], '.topic.json'))
    const errors = []
    const restarted = new Library(root, (error) => errors.push(error))
    await restarted.start()
    t.after(() => restarted.close())
    assert.match(restarted.read({ topic: healthy, reference: 'a.md' }).content, /正常正文/)
    assert.equal(errors.length, 3)
    for (const id of broken) {
        const topic = restarted.list().find((topic) => topic.id === id)
        assert.equal(topic.name, null)
        assert.ok(topic.error.includes(id) && topic.error.includes('.topic.json'))
        assert.throws(() => restarted.read({ topic: id }), /Collection index unavailable/)
    }
    assert.match(catalogPrompt(restarted.list()), /正常主题/)
    assert.doesNotMatch(catalogPrompt(restarted.list()), /null|元数据缺失/)
    await fs.writeFile(join(root, broken[1], '.topic.json'), '{"name":"正常主题"}')
    await assert.rejects(restarted.reindex(broken[1]), /同名/)
    assert.equal(restarted.list().find((topic) => topic.id === broken[1]).name, null)
    await restarted.upload(healthy, '', [{ path: 'b.md', content: '正常主题继续可用' }])
    assert.equal(restarted.list().find((topic) => topic.id === healthy).error, null)
    await fs.writeFile(join(root, broken[0], '.topic.json'), '{"name":"已修复"}')
    await restarted.reindex(broken[0])
    assert.equal(restarted.list().find((topic) => topic.id === broken[0]).error, null)
    await restarted.renameTopic(broken[1], '重新命名')
    assert.equal(restarted.list().find((topic) => topic.id === broken[1]).name, '重新命名')
    await restarted.deleteTopic(broken[2])
    assert.equal(restarted.list().length, 3)
})

test('主题创建失败不遗留半成品目录，文档目录携带当前版本', async (t) => {
    const { library, root } = await fixture(t)
    const id = await library.createTopic('已存在')
    await library.upload(id, '', [{ path: 'a.md', content: '# 初始' }])
    await assert.rejects(createTopicFiles(join(root, id), '不能替换已有主题'))
    assert.deepEqual((await fs.readdir(root)).sort(), [id])
    assert.equal(JSON.parse(await fs.readFile(join(root, id, '.topic.json'), 'utf8')).name, '已存在')
    const first = library.list()[0].entries[0].revision
    assert.equal(first, library.document(id, 'a.md').revision)
    await library.upload(id, '', [{ path: 'a.md', content: '# 覆盖更新' }], true)
    const next = library.list()[0].entries[0].revision
    assert.notEqual(first, next)
    assert.equal(next, library.document(id, 'a.md').revision)
})
