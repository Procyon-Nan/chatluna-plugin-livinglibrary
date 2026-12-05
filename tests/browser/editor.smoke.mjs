import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve, sep } from 'node:path'
import { createRequire } from 'node:module'
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import { Context } from 'cordis'
import { Library } from '../../lib/knowledge/library.js'
import { Config } from '../../lib/index.js'
import { schemaDocument } from '@chatluna/schema'
import { catalogPrompt } from '../../lib/shared/catalog.js'
import { Settings } from '../../lib/integrations/routing.js'
import yaml from '@cordisjs/unyaml/vite'
import { registerAPI } from '../../lib/integrations/webui/actions.js'

// 使用真实页面、BrowserRouter、宿主脏状态接口和插件 API；测试传输只替换 WebSocket。
const project = fileURLToPath(new URL('../../', import.meta.url))
const temporary = join(project, 'tmp')
await fs.mkdir(temporary, { recursive: true })
const root = await fs.mkdtemp(join(temporary, 'editor-browser-'))
const library = new Library(join(root, 'data'))
const ctx = new Context()
const actions = new Map()
let server
let browser
let heldRead
let releaseRead = () => {}
try {
    await library.start()
    ctx.provide('permissions', { levelOf: async () => 4 })
    ctx.provide('chatluna_webui', {
        state() {},
        refresh() {},
        action(name, options, run) {
            actions.set(name, { options, run })
        },
    })
    const instance = 'test:livinglibrary'
    let configDocument = { values: {}, schema: schemaDocument(Config), revision: 'original' }
    registerAPI(ctx, library, instance)
    const require = createRequire(import.meta.url)
    const host = dirname(require.resolve('@chatluna/ui-client/package.json'))
    const stylesheet = (await fs.readdir(join(host, 'dist'))).find((name) => /^index-.*\.css$/.test(name))
    assert.ok(stylesheet, '宿主 WebUI 样式应存在')
    const sourcePath = (path) => JSON.stringify(path.replaceAll('\\', '/'))
    await fs.writeFile(
        join(root, 'index.html'),
        '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><style>@media(max-width:640px){.test-host-nav{display:none!important}}</style></head><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>',
    )
    await fs.writeFile(
        join(root, 'main.tsx'),
        `
        import * as React from 'react';
        import { createRoot } from 'react-dom/client';
        import { BrowserRouter, NavLink, Routes, Route } from 'react-router';
        import registerLibrary from ${sourcePath(join(project, 'dist/client.js'))};
        import { hasUnsavedChanges } from ${sourcePath(join(host, 'client/dirty.ts'))};
        import ${sourcePath(join(host, 'dist', stylesheet))};
        import ${sourcePath(join(project, 'dist/client.css'))};
        window.hasUnsavedChanges = hasUnsavedChanges;
        import { useFormValidation } from '@chatluna/ui-schema-form/client';
        let route, Capabilities;
        function Rules() {
            const validation = useFormValidation();
            const [rule, setRule] = React.useState('global');
            const [saved, setSaved] = React.useState({ global: {}, team: {} });
            const [draft, setDraft] = React.useState(saved[rule]);
            const fallback = {enabled:false, ...(rule === 'team' && saved.global)};
            return <><select aria-label="规则" value={rule} onChange={e=>{setRule(e.target.value);setDraft(saved[e.target.value])}}>
                <option value="global">全局</option><option value="team">团队</option></select>
                <section aria-label="LivingLibrary"><h2>LivingLibrary</h2><Capabilities ruleId={rule} locale="zh" schemaOf={()=>(${JSON.stringify(schemaDocument(Settings))})}
                    validation={validation} valueOf={()=>draft} initialOf={()=>saved[rule]} inheritedOf={()=>fallback}
                    inheritedSourcesOf={()=>({})} inheritedLabel="继承" onChange={(_,v)=>setDraft(v)} /></section>
                <button onClick={()=>setSaved({...saved,[rule]:draft})}>保存规则</button>
                <button onClick={()=>setDraft(saved[rule])}>放弃规则更改</button></>;
        }
        registerLibrary({ slots: { route(value) { route = value }, register(slot, entry, component) { if (slot === "routing.tab" && entry.id === "livinglibrary") Capabilities = component } } });
        const LibraryPage = React.lazy(async () => ({ default: await route.page() }));
        createRoot(document.getElementById('root')!).render(<BrowserRouter><div style={{display:'flex',height:'100dvh'}}>
            <nav className="test-host-nav" style={{width:180,flexShrink:0,padding:16,display:'grid',alignContent:'start',gap:16}}><NavLink to={route.path}>{route.title}</NavLink><NavLink to="/other">宿主其他页面</NavLink></nav>
            <div style={{minWidth:0,flex:1}}><React.Suspense><Routes><Route path={route.path} element={<LibraryPage />} /><Route path="/routing" element={<Rules />} /><Route path="/other" element={<h1>其他页面</h1>} /></Routes></React.Suspense></div>
        </div></BrowserRouter>);
    `,
    )
    await fs.writeFile(
        join(root, 'transport.tsx'),
        `
        import * as React from 'react';
        export * from ${sourcePath(join(host, 'client/index.ts'))};
        export const useLocale = () => ({ active: 'zh' });
        export function useAction(name, options) {
            const [pending, setPending] = React.useState(false);
            return Object.assign(async (input) => {
                setPending(true);
                try { await callAction(name, input); options.onSuccess() }
                finally { setPending(false) }
            }, { pending, offline: Boolean(window.testOffline) })
        }
        export { useDirtyGuard } from ${sourcePath(join(host, 'client/dirty.ts'))};
        export const apiErrorMessage = (error: Error) => error.message;
        export const toast = { error: (text: string) => { window.lastError = text }, success: (text: string) => { window.lastToast = text } };
        export function useLive(name) {
            const [state, setState] = React.useState<any>({ status: 'loading' });
            React.useEffect(() => {
                let active = true;
                let previous;
                const refresh = () => fetch(name === 'livinglibrary.topics' ? '/test/topics' : '/test/state/' + name).then(r => r.text()).then(raw => {
                    if (!active) return;
                    const status = window.testOffline ? 'offline' : 'ready';
                    if (previous === status + raw) return;
                    previous = status + raw;
                    setState({ status, data: JSON.parse(raw) });
                });
                refresh(); const timer = setInterval(refresh, 80);
                return () => { active = false; clearInterval(timer) };
            }, [name]);
            return state;
        }
        export async function callAction(name: string, input: unknown) {
            const response = await fetch('/test/action/' + name, { method: 'POST', body: JSON.stringify(input) });
            const result = await response.json(); if (!response.ok) throw new Error(result.error); return result.value;
        }
    `,
    )
    const config = {
        root,
        configFile: false,
        resolve: {
            alias: { '@chatluna/ui-client/client': join(root, 'transport.tsx') },
            dedupe: ['react', 'react-dom', 'react-router'],
        },
        oxc: { jsx: { runtime: 'automatic' } },
        build: {
            rollupOptions: {
                onwarn(warning, warn) {
                    if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning)
                },
            },
        },
        plugins: [
            yaml(),
            {
                name: 'editor-api',
                configurePreviewServer(server) {
                    server.middlewares.use(async (req, res, next) => {
                        if (!req.url?.startsWith('/test/')) return next()
                        res.setHeader('content-type', 'application/json')
                        try {
                            if (req.url === '/test/topics') return res.end(JSON.stringify(library.list()))
                            if (req.url === '/test/state/livinglibrary.settingsEntry') return res.end(JSON.stringify(instance))
                            if (req.url === '/test/state/plugins.runtime') return res.end('{}')
                            if (req.url === '/test/state/plugins.document') return res.end(JSON.stringify(configDocument))
                            let body = ''
                            for await (const part of req) body += part
                            const name = req.url.slice('/test/action/'.length)
                            if (name === 'plugins.save') {
                                const { id, revision, config } = JSON.parse(body)
                                assert.equal(id, instance)
                                assert.equal(revision, configDocument.revision)
                                configDocument = { ...configDocument, values: config, revision: revision + '1' }
                                return res.end('{}')
                            }
                            if (name === 'livinglibrary.document' && heldRead) {
                                const pending = heldRead
                                heldRead = undefined
                                pending.started.resolve()
                                await pending.release.promise
                            }
                            const action = actions.get(name)
                            const value = await action.run(action.options.input(JSON.parse(body)), { user: 'owner' })
                            res.end(JSON.stringify({ value }))
                        } catch (error) {
                            res.statusCode = 400
                            res.end(JSON.stringify({ error: error.message }))
                        }
                    })
                },
            },
        ],
    }
    await build(config)
    server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
    browser = await chromium.launch({ headless: true, channel: process.env.LIVINGLIBRARY_BROWSER_CHANNEL })
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('dialog', (dialog) => dialog.accept())
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/livinglibrary`)
    async function checkLayout(state) {
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: 900 })
            const metrics = await page.locator('.ll-page').evaluate((element) => {
                const panel = element.querySelector('.ll-layout')
                const style = getComputedStyle(panel)
                const heading = element.querySelector('h1').getBoundingClientRect()
                const bounds = element.getBoundingClientRect()
                const header = element.querySelector('header').getBoundingClientRect()
                return {
                    gutter: parseFloat(style.paddingLeft),
                    headingInset: heading.left - bounds.left,
                    tabGap: element.querySelector('[role="tablist"]').getBoundingClientRect().top - heading.bottom,
                    rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
                    overflow: panel.scrollWidth - panel.clientWidth,
                    bodyOverflow: document.documentElement.scrollWidth - innerWidth,
                    overflowY: style.overflowY,
                    headerGap: panel.getBoundingClientRect().top - header.bottom,
                }
            })
            assert.ok(metrics.gutter >= 16, `${state}/${width}: 页面提供内边距`)
            assert.ok(metrics.headingInset >= 16, `${state}/${width}: 标题不贴边`)
            assert.ok(Math.abs(metrics.tabGap - metrics.rem) < 1, `${state}/${width}: 标题行与分页栏间隔 1rem，实际 ${metrics.tabGap}px`)
            assert.ok(
                metrics.overflow <= 1 && metrics.bodyOverflow <= 1,
                `${state}/${width}: 无横向溢出 ${JSON.stringify(metrics)}`,
            )
            assert.equal(metrics.overflowY, 'auto')
            assert.ok(metrics.headerGap >= 16, `${state}/${width}: 标题栏不遮挡内容`)
            await page.locator('.ll-page').screenshot({ path: join(temporary, `layout-${state}-${width}.png`) })
        }
        await page.setViewportSize({ width: 1440, height: 900 })
    }
    const currentTopic = (name) => page.getByRole('complementary', { name: '文件目录' }).getByRole('heading', { name, exact: true, level: 2 })
    const allTopics = page.getByRole('button', { name: '全部知识集', exact: true })
    const topicRow = (name) => page.getByRole('region', { name: '知识集' }).getByRole('button').filter({ hasText: name })
    const tree = page.getByRole('navigation', { name: '知识集文件' })
    async function selectTopic(name) {
        if (await currentTopic(name).isVisible()) return
        if (await allTopics.isVisible()) await allTopics.click()
        await topicRow(name).click()
    }
    await page.getByText('尚未创建知识集', { exact: true }).waitFor()
    await checkLayout('empty')
    await page.getByRole('button', { name: '新建知识集' }).click()
    await page.getByLabel('知识集名称', { exact: true }).fill('Linux 系统')
    await page.getByRole('button', { name: '确定', exact: true }).click()
    await currentTopic('Linux 系统').waitFor()
    const topic = library.list()[0].id
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: '上传文档', exact: true }).click()
    await (
        await chooser
    ).setFiles([
        { name: '正文.md', mimeType: 'text/markdown', buffer: Buffer.from('# 初始正文') },
        {
            name: '系统运维手册.md',
            mimeType: 'text/markdown',
            buffer: Buffer.from(
                '# 系统运维手册\n\n## 日志检查\n\n使用 **journalctl** 检查服务日志。\n\n## 备份策略\n\n每天备份配置文件。',
            ),
        },
    ])
    await page.getByRole('button', { name: '开始导入' }).click()
    await page.getByRole('button', { name: '新建目录' }).click()
    await page.getByLabel('目录名称', { exact: false }).fill('系统架构/内核')
    await page.getByRole('button', { name: '确定', exact: true }).click()
    await page.getByRole('button', { name: '系统架构', exact: true }).waitFor()
    const importDir = join(root, '常用指令')
    await fs.mkdir(importDir)
    const paragraphs = '分区说明。\n\n'.repeat(30)
    await fs.writeFile(join(importDir, '磁盘管理.md'), [
        '---', 'title: 磁盘', '---', '', '# 磁盘管理', '', '> ## 磁盘管理', '',
        paragraphs, '## 磁盘管理', '', paragraphs, '## 查看分区',
    ].join('\n'))
    await page.getByRole('button', { name: '更多上传方式' }).click()
    const directoryChooser = page.waitForEvent('filechooser')
    await page.getByRole('menuitem', { name: '上传目录' }).click()
    await (await directoryChooser).setFiles(importDir)
    await page.getByRole('button', { name: '开始导入' }).click()
    await page.getByRole('button', { name: '常用指令', exact: true }).click()
    await tree.getByRole('button', { name: '磁盘管理.md', exact: true }).click()
    await page.getByRole('article').getByRole('heading', { name: '查看分区' }).waitFor()
    await page.getByRole('button', { name: '磁盘管理.md 的操作' }).click()
    await page.getByRole('menuitem', { name: '移动或重命名' }).click()
    await page.getByLabel('目标路径').fill('常用指令/磁盘分区.md')
    await page.getByRole('button', { name: '确定' }).click()
    await page.getByRole('button', { name: '磁盘分区.md', exact: true }).waitFor()
    await page.locator('.ll-document-bar').getByText('常用指令/磁盘分区.md').waitFor()
    await library.createTopic('运维规范')
    await page.reload()
    await topicRow('Linux 系统').waitFor()
    await topicRow('运维规范').waitFor()
    assert.equal(await tree.count(), 0)
    assert.equal(await page.getByRole('navigation', { name: '当前位置' }).count(), 0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const title = page.locator(`[data-topic-heading="${topic}"]`)
    const titleStyle = () => title.evaluate((el) => {
        const { fontSize, fontWeight, lineHeight, color } = getComputedStyle(el)
        return [fontSize, fontWeight, lineHeight, color]
    })
    const catalogStyle = await titleStyle()
    const movement = await title.evaluate(async (el) => {
        const sourceX = el.getBoundingClientRect().x
        el.querySelector('button').click()
        await new Promise(requestAnimationFrame)
        const target = document.querySelector('.ll-tree-bar h2')
        const animation = target.getAnimations()[0]
        const start = animation.effect.getKeyframes()[0].transform
        await animation.finished
        return { distance: sourceX - target.getBoundingClientRect().x, start }
    })
    assert.ok(movement.distance > 50)
    assert.ok(Math.abs(parseFloat(movement.start.match(/translate\(([-.\d]+)/)[1]) - movement.distance) < 1)
    assert.deepEqual(await titleStyle(), catalogStyle)
    assert.equal(await tree.getByRole('button', { name: '知识集索引' }).getAttribute('aria-current'), 'page')
    await page.getByRole('region', { name: '阅读区' }).getByRole('heading', { name: 'Linux 系统' }).waitFor()
    const homeBox = await allTopics.boundingBox()
    assert.ok(homeBox.x + homeBox.width <= (await title.boundingBox()).x)
    await allTopics.click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const overview = page.getByRole('region', { name: '知识集', exact: true })
    await overview.getByRole('button', { name: '系统运维手册.md', exact: true }).click()
    await page.getByRole('article').getByRole('heading', { name: '日志检查' }).waitFor()
    await currentTopic('Linux 系统').waitFor()
    assert.equal(await title.evaluate((el) => el.getAnimations().length), 0)
    assert.equal(await page.getByRole('button', { name: '新建知识集' }).count(), 0)
    await page.getByRole('button', { name: '上传文档', exact: true }).waitFor()
    const toolbarQuery = page.getByRole('searchbox', { name: '查询' })
    await toolbarQuery.fill('内核')
    await page.getByRole('list', { name: '查询结果' }).waitFor()
    await toolbarQuery.press('Escape')
    await page.getByRole('list', { name: '查询结果' }).waitFor({ state: 'hidden' })
    await page.getByRole('article').getByRole('heading', { name: '日志检查' }).waitFor()
    await page.getByRole('button', { name: '清除查询' }).click()
    await allTopics.click()
    await overview.getByRole('button', { name: '系统架构', exact: true }).click()
    await tree.getByRole('button', { name: '内核', exact: true }).waitFor()
    await allTopics.click()
    await checkLayout('topics')
    const tab = (name) => page.getByRole('tab', { name, exact: true })
    const removedTopic = await library.createTopic('临时知识集')
    await topicRow('临时知识集').click()
    await currentTopic('临时知识集').waitFor()
    await tab('插件使用指南').click()
    const guide = page.getByRole('tabpanel', { name: '插件使用指南' })
    await guide.getByRole('button', { name: 'Bot 怎样查阅知识库' }).click()
    const guideScroll = await guide.evaluate((node) => node.scrollTop)
    assert.ok(guideScroll > 0)
    await library.deleteTopic(removedTopic)
    await page.locator('.ll-tree-bar').waitFor({ state: 'detached' })
    assert.equal(await guide.evaluate((node) => node.scrollTop), guideScroll, '知识集被删除时应保留指南阅读位置')
    await tab('知识集').click()
    await page.getByRole('heading', { name: 'LivingLibrary', exact: true }).waitFor()
    const saveSettings = page.getByRole('button', { name: '保存更改' })
    const directory = page.getByRole('textbox', { name: '知识库保存目录', exact: true })
    await tab('知识集').press('ArrowRight')
    await directory.waitFor()
    for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 })
        let origin
        for (const name of ['知识集', '插件使用指南', '插件配置']) {
            await tab(name).click()
            const panel = page.getByRole('tabpanel', { name })
            if (name === '插件配置') await directory.waitFor()
            const bounds = await panel.evaluate(async (element) => {
                await Promise.all(element.getAnimations().map((animation) => animation.finished))
                const rect = (node) => node.getBoundingClientRect()
                const tabs = rect(document.querySelector('[role=tablist]'))
                const content = rect(element)
                return [tabs.x, tabs.y, content.x, content.y]
            })
            if (origin) assert.deepEqual(bounds, origin, `${width}px 切页时标签栏和面板位置应保持稳定`)
            origin = bounds
            if (name === '知识集') continue
            const panelBox = await panel.evaluate((node) => {
                const css = getComputedStyle(node)
                const left = parseFloat(css.paddingLeft)
                return { x: node.getBoundingClientRect().x + left, width: node.clientWidth - left - parseFloat(css.paddingRight) }
            })
            const nav = panel.getByRole('navigation', { name: '本页目录' })
            const contentBox = await nav.locator('..').boundingBox()
            assert.equal(contentBox.width, Math.min(panelBox.width, 1024))
            assert.ok(Math.abs((panelBox.width - contentBox.width) / 2 - (contentBox.x - panelBox.x)) < 1)
            const navBox = await nav.boundingBox()
            const body = name === '插件配置' ? panel.getByRole('region', { name: '知识库存储' }) : panel.getByRole('article')
            const bodyBox = await body.boundingBox()
            if (width === 1440) assert.ok(navBox.x >= bodyBox.x + bodyBox.width)
            else assert.ok(navBox.y + navBox.height <= bodyBox.y)
            if (name === '插件配置') {
                await nav.getByRole('button', { name: '知识库存储' }).click()
                assert.equal(await page.evaluate(() => document.activeElement.id), 'livinglibrary-settings-storage')
            } else {
                if (width === 1440) {
                    const intro = await panel.locator('header p').boundingBox()
                    const gap = await nav.locator('..').evaluate((grid) => parseFloat(getComputedStyle(grid).rowGap))
                    assert.ok(Math.abs(bodyBox.y - intro.y - intro.height - gap) < 1, '右侧目录不应撑高指南简介')
                }
                await page.locator('.ll-page').screenshot({ path: join(temporary, `layout-guide-${width}.png`) })
                await page.evaluate((dark) => document.documentElement.classList.toggle('dark', dark), width === 1440)
                const header = page.locator('.ll-page > header')
                const botSection = nav.getByRole('button', { name: 'Bot 怎样查阅知识库' })
                await botSection.hover()
                const beforeScroll = await header.screenshot({ animations: 'disabled' })
                await botSection.click()
                assert.equal(await page.evaluate(() => document.activeElement.id), 'livinglibrary-guide-bot')
                assert.ok(await panel.evaluate((node) => node.scrollTop > 0))
                const headerBox = await header.boundingBox()
                assert.ok((await panel.boundingBox()).y >= headerBox.y + headerBox.height)
                assert.ok(beforeScroll.equals(await header.screenshot({ animations: 'disabled' })), `${width}px 滚动指南时页头外观应保持一致`)
                await page.evaluate(() => document.documentElement.classList.remove('dark'))
                assert.equal(await panel.getByRole('link', { name: '打开对话能力设置' }).getAttribute('href'), '/routing?tab=capabilities')
            }
        }
        const tabsBox = await page.getByRole('tablist').boundingBox()
        for (const button of [page.getByRole('button', { name: '放弃更改' }), saveSettings]) {
            const box = await button.boundingBox()
            assert.ok(Math.abs(box.y + box.height / 2 - tabsBox.y - tabsBox.height / 2) < 1)
            assert.ok(box.x >= tabsBox.x + tabsBox.width && box.x + box.width <= width)
        }
        await page.locator('.ll-page').screenshot({ path: join(temporary, `layout-settings-${width}.png`) })
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    assert.equal(await page.getByRole('tabpanel', { name: '插件配置' }).getByRole('switch').count(), 0)
    const promptPreview = page.getByRole('tabpanel', { name: '插件配置' }).getByRole('region', { name: '系统提示词预览' })
    assert.equal(await promptPreview.locator('pre').textContent(), catalogPrompt(library.list()))
    const savedDirectory = await directory.inputValue()
    await directory.fill('data/temp')
    await page.getByRole('button', { name: '放弃更改' }).click()
    assert.equal(await directory.inputValue(), savedDirectory)
    await directory.fill('data/new')
    await page.evaluate(() => { window.testOffline = true })
    await page.waitForFunction(() => document.querySelector('button[title="保存更改"]').disabled)
    assert.equal(await saveSettings.isDisabled(), true)
    await page.evaluate(() => { window.testOffline = false })
    await page.waitForFunction(() => !document.querySelector('button[title="保存更改"]').disabled)
    assert.equal(await directory.inputValue(), 'data/new')
    await saveSettings.click()
    await page.waitForFunction(() => window.lastToast === '插件配置已保存。')
    assert.equal(configDocument.values.dataDirectory, 'data/new')
    await page.reload()
    await tab('插件配置').click()
    assert.equal(await directory.inputValue(), 'data/new')
    await tab('插件使用指南').click()
    await page.getByRole('link', { name: '打开对话能力设置' }).click()
    const read = page.getByRole('switch', { name: '启用知识库功能', exact: true })
    await read.waitFor()
    assert.equal(await page.getByRole('switch').count(), 1)
    const region = page.getByRole('region', { name: 'LivingLibrary', exact: true })
    assert.equal(await region.getByText('LivingLibrary', { exact: true }).count(), 1)
    assert.equal(await page.getByRole('heading', { name: '系统提示词预览' }).count(), 0)
    await read.click()
    const write = region.getByRole('switch', { name: '允许修改知识库内容', exact: true })
    await write.waitFor()
    assert.equal(await write.isChecked(), false)
    await write.click()
    const label = '可用的知识集，未选择时全部可用'
    const picker = region.getByRole('button', { name: label, exact: true })
    const labelBox = await region.getByText(label, { exact: true }).boundingBox()
    const pickerBox = await picker.boundingBox()
    assert.ok(pickerBox.x >= labelBox.x + labelBox.width)
    const selectedTopic = region.getByRole('button', { name: '移除 Linux 系统', exact: true })
    await picker.click()
    await page.getByRole('option', { name: 'Linux 系统', exact: true }).click()
    await page.keyboard.press('Escape')
    await selectedTopic.waitFor()
    await page.getByText('保存规则', { exact: true }).click()
    await page.getByLabel('规则', { exact: true }).selectOption('team')
    assert.equal(await write.isChecked(), true)
    await selectedTopic.click()
    await selectedTopic.waitFor({ state: 'hidden' })
    await page.getByText('放弃规则更改').click()
    await selectedTopic.waitFor()
    await read.click()
    await picker.waitFor({ state: 'hidden' })
    await page.getByText('放弃规则更改').click()
    await picker.waitFor()
    await read.click()
    await page.getByText('保存规则', { exact: true }).click()
    await page.getByLabel('规则', { exact: true }).selectOption('global')
    await selectedTopic.waitFor()
    await page.getByLabel('规则', { exact: true }).selectOption('team')
    await picker.waitFor({ state: 'hidden' })
    await page.getByRole('link', { name: 'LivingLibrary', exact: true }).click()
    await tab('知识集').click()
    const search = page.getByRole('searchbox', { name: '查询' })
    const results = page.getByRole('list', { name: '查询结果' })
    const createBounds = await page.getByRole('button', { name: '新建知识集' }).boundingBox()
    const searchBounds = await search.boundingBox()
    assert.ok(createBounds.x >= searchBounds.x + searchBounds.width)
    assert.ok(Math.abs(createBounds.y + createBounds.height / 2 - searchBounds.y - searchBounds.height / 2) < 3)
    await search.fill('JOURNALCTL')
    const byContent = results.getByRole('button', { name: /系统运维手册\.md.*journalctl/ })
    await byContent.click()
    await tree.getByRole('button', { name: '展开 常用指令' }).click()
    await search.fill('内核')
    await results.getByRole('button', { name: /系统架构\/内核/ }).click()
    await tree.getByRole('button', { name: '磁盘分区.md', exact: true }).waitFor()
    await search.fill('JOURNALCTL')
    await byContent.click()
    await page.getByRole('article').getByRole('heading', { name: '日志检查' }).waitFor()
    await allTopics.click()
    assert.equal(await search.inputValue(), 'JOURNALCTL')
    await search.fill('磁盘分区.md')
    await results.getByRole('button', { name: /常用指令\/磁盘分区\.md/ }).waitFor()
    await search.fill('内核')
    await results.getByRole('button', { name: /系统架构\/内核/ }).click()
    assert.equal(await tree.getByRole('button', { name: '收起 内核', exact: true }).getAttribute('aria-expanded'), 'true')
    await allTopics.click()
    await search.fill('不存在的关键词')
    await page.getByText('没有匹配结果', { exact: true }).waitFor()
    await search.fill('运维规范')
    await page.setViewportSize({ width: 390, height: 900 })
    await results.getByRole('button', { name: '运维规范', exact: true }).click()
    await currentTopic('运维规范').waitFor()
    await allTopics.click()
    await page.getByRole('button', { name: '清除查询' }).click()
    await selectTopic('Linux 系统')
    const indexReader = page.getByRole('region', { name: '阅读区' })
    assert.equal(await tree.isVisible(), false)
    assert.equal(await indexReader.getByText(/查看.*原文/).count(), 0)
    await indexReader.getByRole('heading', { name: 'Linux 系统', exact: true }).waitFor()
    const folder = indexReader.getByText('常用指令/', { exact: true })
    await folder.click()
    await indexReader.getByRole('button', { name: '磁盘分区.md' }).waitFor({ state: 'hidden' })
    await folder.click()
    const branches = await indexReader.locator('.ll-index > ul > li').evaluateAll((items) =>
        items.map((item) => ({
            continues: getComputedStyle(item, '::before').display !== 'none',
            arm: parseFloat(getComputedStyle(item, '::after').borderBottomWidth),
        })),
    )
    assert.ok(branches.length > 1)
    assert.ok(branches.every(({ continues, arm }, i) => arm === 1 && continues === (i < branches.length - 1)))
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await page.locator('.ll-index').screenshot({ path: join(temporary, 'index-tree-dark.png') })
    await page.evaluate(() => document.documentElement.classList.remove('dark'))
    await page.setViewportSize({ width: 390, height: 900 })
    const chapters = indexReader.getByRole('button', { name: '磁盘管理', exact: true })
    for (const [i, tag] of ['H1', 'H2'].entries()) {
        await chapters.nth(i).click()
        await page.waitForFunction((tag) => document.activeElement?.tagName === tag &&
            document.activeElement.textContent === '磁盘管理' && !document.activeElement.closest('blockquote'), tag)
        const target = await page.locator(':focus').boundingBox()
        const toolbar = await page.locator('.ll-browser-toolbar').boundingBox()
        assert.ok(target.y >= toolbar.y + toolbar.height - 1 && target.y < 900, '目标章节在窄屏查询栏下方可见')
        await page.getByRole('button', { name: '文件目录', exact: true }).click()
        await tree.getByRole('button', { name: '知识集索引' }).click()
    }
    await indexReader.getByRole('button', { name: '磁盘分区.md' }).click()
    await indexReader.getByRole('heading', { name: '查看分区' }).waitFor()
    assert.equal(await tree.isVisible(), false)
    assert.equal(await allTopics.isVisible(), true)
    await page.getByRole('button', { name: '文件目录', exact: true }).click()
    const selected = tree.getByRole('button', { name: '磁盘分区.md', exact: true })
    assert.equal(await selected.getAttribute('aria-current'), 'page')
    await tree.getByRole('button', { name: '系统运维手册.md', exact: true }).click()
    await indexReader.getByRole('heading', { name: '日志检查' }).waitFor()
    assert.equal(await indexReader.locator('strong').innerText(), 'journalctl')
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await checkLayout('reading-dark')
    const sidebarBounds = await tree.boundingBox()
    const bodyBounds = await indexReader.boundingBox()
    assert.ok(sidebarBounds.x + sidebarBounds.width <= bodyBounds.x)
    await tree.getByRole('button', { name: '展开 系统架构', exact: true }).click()
    await tree.getByRole('button', { name: '内核', exact: true }).waitFor()
    await indexReader.getByRole('heading', { name: '日志检查' }).waitFor()
    await tree.getByRole('button', { name: '内核', exact: true }).click()
    const rows = tree.locator('.ll-tree-row')
    assert.equal(await rows.locator('[aria-current="page"]').count(), 1)
    assert.equal(await rows.locator('[aria-current="page"]').innerText(), '内核')
    const selectedBounds = await tree.locator('[data-selected="true"]').boundingBox()
    const rootBounds = await tree.getByRole('button', { name: '系统架构', exact: true }).locator('..').boundingBox()
    assert.equal(selectedBounds.x, rootBounds.x)
    assert.equal(selectedBounds.width, rootBounds.width)
    for (const row of await tree.locator('.ll-tree-row:has([aria-expanded="true"])[data-selected="false"]').all()) {
        assert.ok(await row.evaluate((el) =>
            [el, el.querySelector('.ll-tree-name'), el.querySelector('.ll-tree-expander')].every(
                (node) => getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)',
            ),
        ))
    }
    await tree.getByRole('button', { name: '收起 系统架构', exact: true }).click()
    assert.equal(await tree.getByRole('button', { name: '内核', exact: true }).count(), 0)
    await page.evaluate(() => document.documentElement.classList.remove('dark'))
    // 已选上传目标被外部删除时，禁止将文件导入失效的位置。
    await tree.getByRole('button', { name: '系统架构 的操作' }).click()
    const nestedChooser = page.waitForEvent('filechooser')
    await page.getByRole('menuitem', { name: '上传文档' }).click()
    await (await nestedChooser).setFiles({ name: '测试.md', mimeType: 'text/markdown', buffer: Buffer.from('# 测试') })
    await page.getByText('保存到 Linux 系统/系统架构', { exact: false }).waitFor()
    await library.remove(topic, '系统架构')
    await page.getByText('目标目录已移动或删除', { exact: false }).waitFor()
    assert.equal(await page.getByRole('button', { name: '开始导入' }).isDisabled(), true)
    await page.getByRole('button', { name: '取消', exact: true }).click()
    const editor = page.getByRole('textbox', { name: 'Markdown 正文' })
    const openDocument = async () => {
        await selectTopic('Linux 系统')
        await tree.getByRole('button', { name: '正文.md', exact: true }).click()
        const edit = page.getByRole('button', { name: '编辑正文', exact: true })
        await edit.or(editor).first().waitFor()
        if (await edit.isVisible()) await edit.click()
    }
    const expectContent = (content) =>
        page.waitForFunction((value) => document.querySelector('textarea')?.value === value, content)
    await openDocument()
    await expectContent('# 初始正文')
    await checkLayout('editor')

    // P1：实际路由卸载、后退和整页刷新均可恢复草稿。
    await editor.fill('跨路由草稿')
    await tree.getByRole('button', { name: '正文.md 的操作' }).click()
    await page.getByRole('menuitem', { name: '移动或重命名' }).click()
    await page.getByText('操作成功后将放弃当前文档尚未保存的修改。', { exact: false }).waitFor()
    await page.getByRole('button', { name: '取消', exact: true }).click()
    assert.equal(await editor.inputValue(), '跨路由草稿')
    await page.waitForFunction(() => window.hasUnsavedChanges())
    await page.getByRole('link', { name: '宿主其他页面' }).click()
    await page.getByRole('heading', { name: '其他页面', exact: true }).waitFor()
    await page.goBack()
    // 先读取另一份文档，再让草稿所在文档首次读取失败；重试应恢复原草稿。
    await selectTopic('Linux 系统')
    await tree.getByRole('button', { name: '系统运维手册.md', exact: true }).click()
    await page.getByRole('article', { name: '正文预览' }).waitFor()
    await page.route(
        '**/test/action/livinglibrary.document',
        (route) => route.fulfill({ status: 503, json: { error: '正文读取中断' } }),
        { times: 1 },
    )
    await tree.getByRole('button', { name: '正文.md', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: '正文读取中断' }).getByRole('button', { name: '重新加载' }).click()
    await expectContent('跨路由草稿')
    await page.reload()
    await selectTopic('Linux 系统')
    await indexReader.getByRole('button', { name: '初始正文', exact: true }).click()
    await indexReader.getByRole('heading', { name: '初始正文', exact: true }).waitFor()
    assert.equal(await indexReader.getByRole('button', { name: '保存', exact: true }).count(), 0)
    await indexReader.getByRole('button', { name: '编辑正文', exact: true }).click()
    await expectContent('跨路由草稿')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await page.waitForFunction(() => !window.hasUnsavedChanges())
    assert.equal(library.document(topic, '正文.md').content, '跨路由草稿')

    // 保存补读和手动重载的旧响应，都不能覆盖已经展示的新版本。
    for (const mode of ['save', 'reload']) {
        let frozenTopics = library.list()
        await page.route('**/test/topics', (route) =>
            frozenTopics ? route.fulfill({ json: frozenTopics }) : route.continue(),
        )
        const heldResponse = Promise.withResolvers()
        const content = mode === 'save' ? '保存中的正文' : library.document(topic, '正文.md').content
        let hold = true
        await page.route('**/test/action/livinglibrary.document', async (route) => {
            if (!hold) return route.continue()
            const response = await route.fetch()
            const body = await response.json()
            if (body.value.content !== content) return route.fulfill({ response })
            hold = false
            heldResponse.resolve(() => route.fulfill({ response }))
        })
        if (mode === 'save') {
            await editor.fill(content)
            await page.getByRole('button', { name: '保存', exact: true }).click()
        } else await page.getByRole('button', { name: '重新加载', exact: true }).click()
        const release = await heldResponse.promise
        frozenTopics = null
        await page.waitForFunction(() => !window.hasUnsavedChanges())
        const newer = `${mode} 请求期间的外部新正文`
        await library.upload(topic, '', [{ path: '正文.md', content: newer }], true)
        await expectContent(newer)
        await release()
        await page.waitForFunction(() => document.querySelector('button[aria-label="重新加载"]')?.disabled === false)
        assert.equal(await editor.inputValue(), newer)
        await page.unroute('**/test/topics')
        await page.unroute('**/test/action/livinglibrary.document')
    }

    // P2：无草稿自动刷新；有草稿保留原内容和版本，明确确认后才替换。
    await library.upload(topic, '', [{ path: '正文.md', content: '# 覆盖上传' }], true)
    await expectContent('# 覆盖上传')
    await editor.fill('本地修改要保留')
    await fs.writeFile(join(library.root, topic, '正文.md'), '# 外部更新')
    await page.getByText('文档已在其他位置更新，当前草稿已保留。', { exact: false }).waitFor()
    assert.equal(await editor.inputValue(), '本地修改要保留')
    assert.equal(await page.getByRole('button', { name: '保存', exact: true }).isDisabled(), true)
    await page.getByRole('button', { name: '重新加载', exact: true }).click()
    await page.getByRole('button', { name: '取消', exact: true }).click()
    assert.equal(await editor.inputValue(), '本地修改要保留')
    await page.getByRole('button', { name: '重新加载', exact: true }).click()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    await expectContent('# 外部更新')
    await page.waitForFunction(() => !window.hasUnsavedChanges())
    assert.equal(
        await page.evaluate(
            () => Object.keys(sessionStorage).filter((key) => key.startsWith('livinglibrary.draft:')).length,
        ),
        0,
    )

    // 旧路由的延迟重新加载不能清除返回后继续编辑的新草稿。
    await editor.fill('即将重新加载的草稿')
    heldRead = { started: Promise.withResolvers(), release: Promise.withResolvers() }
    const delayed = heldRead
    releaseRead = delayed.release.resolve
    await page.getByRole('button', { name: '重新加载', exact: true }).click()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    await delayed.started.promise
    // 弹窗在请求期间仍保持打开；路由切换通过 BrowserRouter 导航来触发卸载。
    await page.evaluate(() => {
        history.pushState(null, '', '/other')
        window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await page.getByRole('heading', { name: '其他页面', exact: true }).waitFor()
    await page.getByRole('link', { name: 'LivingLibrary' }).click()
    await openDocument()
    await expectContent('即将重新加载的草稿')
    await editor.fill('返回后的新草稿')
    const response = page.waitForResponse((response) => response.url().endsWith('/livinglibrary.document'))
    delayed.release.resolve()
    await response
    await page.reload()
    await openDocument()
    await expectContent('返回后的新草稿')

    // P3：元数据故障在页面显示真实 ID，并可从管理入口修复。
    const broken = await library.createTopic('待修复')
    await fs.writeFile(join(library.root, broken, '.topic.json'), '{broken')
    await library.reindex(broken).catch(() => {})
    await allTopics.click()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    await topicRow(broken).click()
    await currentTopic(broken).waitFor()
    await page.getByRole('button', { name: '知识集操作' }).click()
    await page.getByRole('menuitem', { name: '重命名知识集', exact: true }).click()
    await page.getByLabel('知识集名称', { exact: true }).fill('已修复知识集')
    await page.getByRole('button', { name: '确定', exact: true }).click()
    await currentTopic('已修复知识集').waitFor()
    assert.equal(library.list().find((value) => value.id === broken).error, null)
    assert.equal(library.list().find((value) => value.id === topic).error, null)
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => window.lastError), undefined)
    console.log('通过：知识集导航、配置保存、提示词预览、使用指南、文档管理、宽窄屏布局、草稿恢复与版本冲突。')
} finally {
    releaseRead()
    await browser?.close()
    if (server) await new Promise((resolve) => server.httpServer.close(resolve))
    await ctx.fiber.dispose()
    await library.close()
    assert.ok(resolve(root).startsWith(resolve(temporary) + sep))
    await fs.rm(root, { recursive: true, force: true })
}
