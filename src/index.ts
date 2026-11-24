import type { Context } from 'cordis'
import { registerWebUI } from './webui.js'

export const name = 'livinglibrary'

export function apply(ctx: Context) {
    ctx.inject(['chatluna_webui'], registerWebUI)
    ctx.logger.info('LivingLibrary 已加载')
}
