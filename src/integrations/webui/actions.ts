import type { Context } from 'cordis'
import { Schema } from '@chatluna/schema'
import { requireActionLevel, type ActionContext } from '@chatluna/ui-server'
import type { PromptPreview } from '../../shared/webui.js'
import type { Library } from '../../knowledge/library.js'
import { MAX_UPLOAD_FILES } from '../../shared/limits.js'

export function registerPromptPreview(ctx: Context, library: Library, preview: () => PromptPreview) {
    const ui = ctx.chatluna_webui
    ui.state('livinglibrary.prompt', { get: () => preview(), refreshOn: ['chatluna/tool-change'] })
    ctx.effect(() => library.subscribe(() => ui.refresh('livinglibrary.prompt')))
}

export function registerAPI(ctx: Context, library: Library, entryId: string | null) {
    const ui = ctx.chatluna_webui
    const topic = Schema.string().required()
    const path = Schema.string().required()
    const check = (action: ActionContext) => requireActionLevel(ctx, action, 4)
    ui.state('livinglibrary.settingsEntry', { get: () => entryId })
    ui.state('livinglibrary.topics', { get: () => library.list() })
    ctx.effect(() => library.subscribe(() => ui.refresh('livinglibrary.topics')))
    ui.action(
        'livinglibrary.createTopic',
        { input: Schema.object({ name: Schema.string().required() }) },
        async (input, action) => {
            await check(action)
            return { id: await library.createTopic(input.name) }
        },
    )
    ui.action(
        'livinglibrary.renameTopic',
        { input: Schema.object({ topic, name: Schema.string().required() }) },
        async (input, action) => {
            await check(action)
            await library.renameTopic(input.topic, input.name)
        },
    )
    ui.action('livinglibrary.deleteTopic', { input: Schema.object({ topic }) }, async (input, action) => {
        await check(action)
        await library.deleteTopic(input.topic)
    })
    ui.action(
        'livinglibrary.mkdir',
        { input: Schema.object({ topic, path, folder: Schema.string().default('') }) },
        async (input, action) => {
            await check(action)
            await library.mkdir(input.topic, input.path, input.folder)
        },
    )
    ui.action(
        'livinglibrary.upload',
        {
            input: Schema.object({
                topic,
                folder: Schema.string().required(),
                files: Schema.array(Schema.object({ path, content: Schema.string().required() }))
                    .max(MAX_UPLOAD_FILES)
                    .required(),
                overwrite: Schema.boolean().default(false),
            }),
        },
        async (input, action) => {
            await check(action)
            await library.upload(input.topic, input.folder, input.files, input.overwrite)
        },
    )
    ui.action(
        'livinglibrary.move',
        { input: Schema.object({ topic, from: path, to: path }) },
        async (input, action) => {
            await check(action)
            await library.move(input.topic, input.from, input.to)
        },
    )
    ui.action('livinglibrary.remove', { input: Schema.object({ topic, path }) }, async (input, action) => {
        await check(action)
        await library.remove(input.topic, input.path)
    })
    ui.action(
        'livinglibrary.document',
        { readOnly: true, input: Schema.object({ topic, path }) },
        async (input, action) => {
            await check(action)
            return library.document(input.topic, input.path)
        },
    )
    ui.action(
        'livinglibrary.save',
        {
            input: Schema.object({
                topic,
                path,
                content: Schema.string().required(),
                revision: Schema.string().required(),
            }),
        },
        async (input, action) => {
            await check(action)
            await library.save(input.topic, input.path, input.content, input.revision)
        },
    )
    ui.action('livinglibrary.reindex', { input: Schema.object({ topic }) }, async (input, action) => {
        await check(action)
        await library.reindex(input.topic)
    })
}
