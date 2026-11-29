import type { Context } from 'cordis'
import type {} from '@cordisjs/plugin-loader'
import { Schema } from '@chatluna/schema'
import { Library } from './knowledge/library.js'
import { registerKnowledge } from './integrations/bot.js'
import { registerAPI, registerPromptPreview } from './integrations/webui/actions.js'
import { registerWebUI } from './integrations/webui/assets.js'

export const name = 'livinglibrary'

export interface Config {
    injectSystemPrompt: boolean
    dataDirectory: string
}
export const Config: Schema<Config> = Schema.object({
    dataDirectory: Schema.string()
        .default('data/livinglibrary')
        .label('知识库保存目录')
        .description('知识库保存目录，相对于 ChatLuna 运行目录，也可填写绝对路径。'),
    injectSystemPrompt: Schema.boolean()
        .default(true)
        .label('注入系统提示词')
        .description('向 Bot 提供主题名称和根目录的文件、目录名。关闭后仍可调用知识库读取工具。'),
})

export async function apply(ctx: Context, config: Config = Config.parse({})) {
    const library = new Library(config.dataDirectory, (error) =>
        ctx.logger.error('知识库索引更新失败：%s', error.message),
    )
    ctx.effect(() => () => library.close())
    await library.start()
    ctx.inject(['chatluna_webui'], (scope) => {
        registerWebUI(scope)
        registerAPI(scope, library, ctx.fiber.entry?.id ?? null)
    })
    ctx.inject(['tools', 'prompt'], (scope) => {
        const preview = registerKnowledge(scope, library, config.injectSystemPrompt)
        scope.inject(['chatluna_webui'], (ui) => registerPromptPreview(ui, library, preview))
    })
    ctx.logger.info('LivingLibrary 已加载')
}
