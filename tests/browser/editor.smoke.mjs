import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve, sep } from 'node:path'
import { createRequire } from 'node:module'
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import { Context } from 'cordis'
import { Library } from '../../lib/knowledge/library.js'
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
    registerAPI(ctx, library)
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
        let route;
        registerLibrary({ slots: { route(value) { route = value } } });
        const LibraryPage = React.lazy(async () => ({ default: await route.page() }));
        createRoot(document.getElementById('root')!).render(<BrowserRouter><div style={{display:'flex',height:'100dvh'}}>
            <nav className="test-host-nav" style={{width:180,flexShrink:0,padding:16,display:'grid',alignContent:'start',gap:16}}><NavLink to={route.path}>{route.title}</NavLink><NavLink to="/other">宿主其他页面</NavLink></nav>
            <div style={{minWidth:0,flex:1}}><React.Suspense><Routes><Route path={route.path} element={<LibraryPage />} /><Route path="/other" element={<h1>其他页面</h1>} /></Routes></React.Suspense></div>
        </div></BrowserRouter>);
    `,
    )
    await fs.writeFile(
        join(root, 'transport.tsx'),
        `
        import * as React from 'react';
        export { useDirtyGuard } from ${sourcePath(join(host, 'client/dirty.ts'))};
        export const apiErrorMessage = (error: Error) => error.message;
        export const toast = { error: (text: string) => { window.lastError = text }, success: (text: string) => { window.lastToast = text } };
        export function useLive() {
            const [state, setState] = React.useState<any>({ status: 'loading' });
            React.useEffect(() => {
                let active = true;
                const refresh = () => fetch('/test/topics').then(r => r.json()).then(data => { if (active) setState({ status: 'ready', data }) });
                refresh(); const timer = setInterval(refresh, 80);
                return () => { active = false; clearInterval(timer) };
            }, []);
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
            {
                name: 'editor-api',
                configurePreviewServer(server) {
                    server.middlewares.use(async (req, res, next) => {
                        if (!req.url?.startsWith('/test/')) return next()
                        res.setHeader('content-type', 'application/json')
                        try {
                            if (req.url === '/test/topics') return res.end(JSON.stringify(library.list()))
                            let body = ''
                            for await (const part of req) body += part
                            const name = req.url.slice('/test/action/'.length)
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
                const style = getComputedStyle(element)
                const heading = element.querySelector('h1').getBoundingClientRect()
                const bounds = element.getBoundingClientRect()
                const header = element.querySelector('header').getBoundingClientRect()
                return {
                    gutter: parseFloat(style.paddingLeft),
                    headingInset: heading.left - bounds.left,
                    overflow: element.scrollWidth - element.clientWidth,
                    bodyOverflow: document.documentElement.scrollWidth - innerWidth,
                    overflowY: style.overflowY,
                    headerGap: element.querySelector('.ll-layout').getBoundingClientRect().top - header.bottom,
                }
            })
            assert.ok(metrics.gutter >= 16, `${state}/${width}: 页面提供内边距`)
            assert.ok(metrics.headingInset >= 16, `${state}/${width}: 标题不贴边`)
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
    const currentTopic = (name) => page.getByRole('button', { name: `切换知识主题，当前为${name}`, exact: true })
    async function selectTopic(name) {
        await page.getByRole('button', { name: /^切换知识主题/ }).click()
        await page.getByRole('option').filter({ hasText: name }).click()
    }
    await page.getByText('尚未创建知识主题', { exact: true }).waitFor()
    await checkLayout('empty')
    await page.getByRole('button', { name: '新建主题' }).click()
    await page.getByLabel('主题名称', { exact: true }).fill('Linux 系统')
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
    await fs.writeFile(join(importDir, '磁盘管理.md'), '# 磁盘管理\n\n## 查看分区')
    await page.getByRole('button', { name: '更多上传方式' }).click()
    const directoryChooser = page.waitForEvent('filechooser')
    await page.getByRole('menuitem', { name: '上传目录' }).click()
    await (await directoryChooser).setFiles(importDir)
    await page.getByRole('button', { name: '开始导入' }).click()
    await page.getByRole('button', { name: '常用指令', exact: true }).click()
    await page.getByRole('button', { name: '磁盘管理.md 的操作' }).click()
    await page.getByRole('menuitem', { name: '移动或重命名' }).click()
    await page.getByLabel('目标路径').fill('常用指令/磁盘分区.md')
    await page.getByRole('button', { name: '确定' }).click()
    await page.getByRole('button', { name: '磁盘分区.md', exact: true }).waitFor()
    await page.getByRole('button', { name: '全部文件' }).click()
    await library.createTopic('运维规范')
    await checkLayout('files')
    await page.setViewportSize({ width: 390, height: 900 })
    await selectTopic('运维规范')
    await currentTopic('运维规范').waitFor()
    await page.setViewportSize({ width: 1440, height: 900 })
    await selectTopic('Linux 系统')
    await page.getByRole('tab', { name: '主题索引' }).click()
    await page.getByRole('button', { name: '系统运维手册.md' }).click()
    await page.getByRole('article', { name: '正文预览' }).getByRole('heading', { name: '日志检查' }).waitFor()
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await checkLayout('reading-dark')
    await page.getByRole('button', { name: '全部文件' }).click()
    await checkLayout('files-dark')
    await page.evaluate(() => document.documentElement.classList.remove('dark'))
    await page.getByRole('button', { name: '系统架构', exact: true }).click()
    await library.remove(topic, '系统架构')
    await page.getByText('这个位置已移动或删除').waitFor()
    assert.equal(await page.getByRole('button', { name: '上传文档' }).count(), 0)
    await page.getByRole('button', { name: '返回全部文件' }).click()
    const editor = page.getByRole('textbox', { name: 'Markdown 正文' })
    const openDocument = async () => {
        await selectTopic('Linux 系统')
        await page.getByRole('button', { name: '正文.md', exact: true }).click()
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
    await page.waitForFunction(() => window.hasUnsavedChanges())
    await page.getByRole('link', { name: '宿主其他页面' }).click()
    await page.getByRole('heading', { name: '其他页面', exact: true }).waitFor()
    await page.goBack()
    // 先读取另一份文档，再让草稿所在文档首次读取失败；重试应恢复原草稿。
    await selectTopic('Linux 系统')
    await page.getByRole('button', { name: '系统运维手册.md', exact: true }).click()
    await page.getByRole('article', { name: '正文预览' }).waitFor()
    await page.getByRole('button', { name: '全部文件' }).click()
    await page.route(
        '**/test/action/livinglibrary.document',
        (route) => route.fulfill({ status: 503, json: { error: '正文读取中断' } }),
        { times: 1 },
    )
    await page.getByRole('button', { name: '正文.md', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: '正文读取中断' }).getByRole('button', { name: '重新加载' }).click()
    await expectContent('跨路由草稿')
    await page.reload()
    await openDocument()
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
    await selectTopic(broken)
    await page.getByRole('button', { name: '确认', exact: true }).click()
    await currentTopic(broken).waitFor()
    await page.getByRole('button', { name: '主题操作' }).click()
    await page.getByRole('menuitem', { name: '重命名主题', exact: true }).click()
    await page.getByLabel('主题名称', { exact: true }).fill('已修复主题')
    await page.getByRole('button', { name: '确定', exact: true }).click()
    await currentTopic('已修复主题').waitFor()
    assert.equal(library.list().find((value) => value.id === broken).error, null)
    assert.equal(library.list().find((value) => value.id === topic).error, null)
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => window.lastError), undefined)
    console.log('通过：建库、文件与目录上传、移动、主题选择、索引阅读、宽窄屏布局、草稿恢复、版本冲突与故障主题管理。')
} finally {
    releaseRead()
    await browser?.close()
    if (server) await new Promise((resolve) => server.httpServer.close(resolve))
    await ctx.fiber.dispose()
    await library.close()
    assert.ok(resolve(root).startsWith(resolve(temporary) + sep))
    await fs.rm(root, { recursive: true, force: true })
}
