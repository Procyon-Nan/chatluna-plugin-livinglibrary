import type { Context } from 'cordis'
import Schema from 'schemastery'
import { Library } from './knowledge/library.js'
import { registerKnowledge } from './integrations/bot.js'
import { registerAPI } from './integrations/webui/actions.js'
import { registerWebUI } from './integrations/webui/assets.js'

export const name = 'livinglibrary'

export interface Config {
    dataDirectory: string
}
export const Config: Schema<Config> = Schema.object({
    dataDirectory: Schema.string()
        .default('data/livinglibrary')
        .description('知识库保存目录，相对于 ChatLuna 运行目录，也可填写绝对路径。'),
})

export async function apply(ctx: Context, config: Config = { dataDirectory: 'data/livinglibrary' }) {
    const library = new Library(config.dataDirectory, (error) =>
        ctx.logger.error('知识库索引更新失败：%s', error.message),
    )
    ctx.effect(() => () => library.close())
    await library.start()
    ctx.inject(['chatluna_webui'], (scope) => {
        registerWebUI(scope)
        registerAPI(scope, library)
    })
    ctx.inject(['tools', 'prompt'], (scope) => registerKnowledge(scope, library))
    ctx.logger.info('LivingLibrary 已加载')
}
