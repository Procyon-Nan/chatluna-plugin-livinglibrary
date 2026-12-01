import type { Context } from 'cordis'
import { lazySlot } from '@chatluna/ui-client/client'
import type {} from '../src/shared/webui.js'
import './style.css'

export default function apply(ctx: Context) {
    ctx.slots.register(
        'routing.tab',
        { id: 'livinglibrary' },
        lazySlot(async () => (await import('./capabilities.js')).Capabilities),
    )
    ctx.slots.route({
        path: '/livinglibrary',
        page: async () => (await import('./page.js')).LibraryPage,
        title: 'LivingLibrary',
        icon: 'library',
        order: 37,
        group: 'capabilities',
        groupOrder: 36,
    })
}
