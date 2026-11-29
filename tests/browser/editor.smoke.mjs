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
    const topic = await library.createTopic('编辑回归')
    await library.upload(topic, '', [{ path: '正文.md', content: '# 初始正文' }])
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
        '<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>',
    )
    await fs.writeFile(
        join(root, 'main.tsx'),
        `
        import * as React from 'react';
        import { createRoot } from 'react-dom/client';
        import { BrowserRouter, NavLink, Routes, Route } from 'react-router';
        import { LibraryPage } from ${sourcePath(join(project, 'client/page.tsx'))};
        import { hasUnsavedChanges } from ${sourcePath(join(host, 'client/dirty.ts'))};
        import ${sourcePath(join(host, 'dist', stylesheet))};
        import ${sourcePath(join(project, 'client/style.css'))};
        window.hasUnsavedChanges = hasUnsavedChanges;
        createRoot(document.getElementById('root')!).render(<BrowserRouter><div style={{display:'flex'}}>
            <nav style={{width:180,flexShrink:0,padding:16,display:'grid',alignContent:'start',gap:16}}><NavLink to="/livinglibrary">知识库入口</NavLink><NavLink to="/other">宿主其他页面</NavLink></nav>
            <div style={{padding:24,minWidth:0,flex:1}}><Routes><Route path="/livinglibrary" element={<LibraryPage />} /><Route path="/other" element={<h1>其他页面</h1>} /></Routes></div>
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
    const openDocument = () => page.locator('.ll-file-open').filter({ hasText: '正文.md' }).click()
    const editor = page.getByRole('textbox', { name: 'Markdown 正文' })
    const expectContent = (content) =>
        page.waitForFunction((value) => document.querySelector('textarea')?.value === value, content)
    await openDocument()
    await expectContent('# 初始正文')

    // P1：实际路由卸载、后退和整页刷新均可恢复草稿。
    await editor.fill('跨路由草稿')
    await page.waitForFunction(() => window.hasUnsavedChanges())
    await page.getByRole('link', { name: '宿主其他页面' }).click()
    await page.getByRole('heading', { name: '其他页面', exact: true }).waitFor()
    await page.goBack()
    await openDocument()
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
        await page.waitForFunction(
            () =>
                [...document.querySelectorAll('button')].find((button) => button.textContent.includes('重新加载'))
                    ?.disabled === false,
        )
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
    await page.getByRole('link', { name: '知识库入口' }).click()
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
    await page.locator('.ll-topic').filter({ hasText: broken }).click()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    await page.getByRole('heading', { name: broken, exact: true }).waitFor()
    await page.getByRole('button', { name: '重命名主题', exact: true }).click()
    await page.getByLabel('主题名称', { exact: true }).fill('已修复主题')
    await page.getByRole('button', { name: '确定', exact: true }).click()
    await page.getByRole('heading', { name: '已修复主题', exact: true }).waitFor()
    assert.equal(library.list().find((value) => value.id === broken).error, null)
    assert.equal(library.list().find((value) => value.id === topic).error, null)
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => window.lastError), undefined)
    console.log('通过：宿主路由草稿恢复、同标签页刷新、版本刷新与冲突恢复、故障主题管理。')
} finally {
    releaseRead()
    await browser?.close()
    if (server) await new Promise((resolve) => server.httpServer.close(resolve))
    await ctx.fiber.dispose()
    await library.close()
    assert.ok(resolve(root).startsWith(resolve(temporary) + sep))
    await fs.rm(root, { recursive: true, force: true })
}
