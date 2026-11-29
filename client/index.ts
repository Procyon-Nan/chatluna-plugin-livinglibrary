import type { Context } from 'cordis'
import type {} from '@chatluna/ui-client/client'
import type {} from '../src/shared/webui.js'
import './style.css'

export default function apply(ctx: Context) {
    ctx.locale.register('livinglibrary', {
        zh: { title: '知识库' },
        en: { title: 'Knowledge Library' },
    })
    ctx.slots.route({
        path: '/livinglibrary',
        page: async () => (await import('./page.js')).LibraryPage,
        title: '知识库',
        icon: 'library',
        order: 37,
        group: 'capabilities',
        groupOrder: 36,
    })
}
