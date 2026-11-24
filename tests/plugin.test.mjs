import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { Context, FiberState } from 'cordis'
import * as library from 'chatluna-plugin-livinglibrary'

test('插件可以独立启动，在 WebUI 服务就绪后挂载已构建的入口', { timeout: 5000 }, async t => {
    const ctx = new Context()
    t.after(() => ctx.fiber.dispose())
    const fiber = await ctx.plugin(library)
    assert.equal(fiber.state, FiberState.ACTIVE)

    const mounted = Promise.withResolvers()
    ctx.provide('chatluna_webui', {
        config: { devMode: true },
        addEntry(files) { mounted.resolve(files) }
    })
    const { baseUrl, source, bundle } = await mounted.promise
    assert.ok(existsSync(new URL(source, baseUrl)))
    assert.ok(existsSync(new URL(bundle, baseUrl)))
    await fiber.dispose()
    assert.equal(fiber.state, FiberState.DISPOSED)
})
