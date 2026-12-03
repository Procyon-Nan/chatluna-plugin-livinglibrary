import type { Context } from 'cordis'
import type {} from '@cordisjs/plugin-loader'
import { Schema } from '@chatluna/schema'
import { Library } from './knowledge/library.js'
import { registerSettings } from './integrations/routing.js'
import { registerKnowledge } from './integrations/bot.js'
import { registerMaintenance } from './integrations/maintenance.js'
import { registerAPI } from './integrations/webui/actions.js'
import { registerWebUI } from './integrations/webui/assets.js'

export const name = 'livinglibrary'

export interface Config {
    dataDirectory: string
}
export const Config: Schema<Config> = Schema.object({
    dataDirectory: Schema.string()
        .default('data/livinglibrary')
        .label('知识库保存目录')
        .description('知识库保存目录，相对于 ChatLuna 运行目录，也可填写绝对路径。'),
})

export async function apply(ctx: Context, config: Config = Config.parse({})) {
    const library = new Library(config.dataDirectory, (error) =>
        ctx.logger.error('知识库索引更新失败：%s', error.message),
    )
    ctx.effect(() => () => library.close())
    await library.start()
    ctx.inject(['chatluna_webui'], (scope) => {
        registerWebUI(scope)
        scope.inject(['permissions'], (api) => registerAPI(api, library, ctx.fiber.entry?.id ?? null))
    })
    ctx.inject(['routing'], (scope) => {
        registerSettings(scope)
        scope.inject(['tools', 'prompt', 'permissions'], (bot) => registerKnowledge(bot, library))
        scope.inject(['agents', 'skills', 'tools', 'permissions'], (bot) => registerMaintenance(bot, library))
    })
    ctx.logger.info('LivingLibrary 已加载')
}
