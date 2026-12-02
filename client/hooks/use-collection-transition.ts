import { useLayoutEffect, useRef, type RefObject } from 'react'

function heading(page: HTMLElement, id: string) {
    return page.querySelector<HTMLElement>(`[data-topic-heading="${CSS.escape(id)}"]`)
}

/** 总览和侧栏共用标题样式，在两次布局之间按实际坐标平移。 */
export function useCollectionTransition(pageRef: RefObject<HTMLDivElement | null>, topicId?: string) {
    const origin = useRef<{ id: string; bounds: DOMRect } | null>(null)
    const catalogScroll = useRef(0)

    useLayoutEffect(() => {
        const page = pageRef.current
        if (!page) return
        page.scrollTop = topicId ? 0 : catalogScroll.current
        const previous = origin.current
        origin.current = null
        if (!previous) return
        const title = heading(page, previous.id)
        if (!title) return
        const target = title.getBoundingClientRect()
        const dx = previous.bounds.left - target.left
        const dy = previous.bounds.top - target.top
        const animation = title.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
            { duration: 310, easing: 'cubic-bezier(.22, 1, .36, 1)' },
        )
        return () => animation.cancel()
    }, [pageRef, topicId])

    return (nextTopic: string) => {
        const page = pageRef.current
        if (!page || nextTopic === topicId) return
        if (!topicId) catalogScroll.current = page.scrollTop
        origin.current = null
        if ((topicId && nextTopic) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const id = topicId || nextTopic
        const title = heading(page, id)
        if (title) origin.current = { id, bounds: title.getBoundingClientRect() }
    }
}
