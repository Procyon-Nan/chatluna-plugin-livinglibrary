import { existsSync, watch } from 'node:fs'
import type { Context } from 'cordis'
import type {} from '@chatluna/ui-server'

export function registerWebUI(ctx: Context) {
    const ui = ctx.chatluna_webui
    const files = { baseUrl: import.meta.url, source: '../../../client/index.ts', bundle: '../../../dist/client.js' }
    let entry = ui.addEntry(files)

    // yarn dev 在整次写包结束后更新标记；发布包只挂载预构建资源。
    if (ui.config.devMode || !existsSync(new URL('../../../scripts/build-client.mjs', import.meta.url))) return
    ctx.effect(() => {
        const watcher = watch(new URL('../../../', import.meta.url), (_, file) => {
            if (file !== '.webui-reload') return
            const previous = entry
            entry = ui.addEntry(files)
            previous.dispose()
        })
        return () => watcher.close()
    })
}
