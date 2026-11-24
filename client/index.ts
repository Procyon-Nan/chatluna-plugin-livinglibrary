import type { Context } from 'cordis'
import type {} from '@chatluna/ui-client/client'

export default function apply(ctx: Context) {
    ctx.locale.register('livinglibrary', {
        zh: { title: '知识库' },
        en: { title: 'Knowledge Library' }
    })
}
