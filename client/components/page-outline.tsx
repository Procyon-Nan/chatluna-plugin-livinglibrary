interface OutlineItem {
    id: string
    title: string
}

export function PageOutline({ items }: { items: readonly OutlineItem[] }) {
    function goTo(id: string) {
        const heading = document.getElementById(id)
        heading?.focus({ preventScroll: true })
        heading?.scrollIntoView({ block: 'start' })
    }

    return (
        <nav
            aria-label="本页目录"
            className="border-l border-border pl-4 @3xl:sticky @3xl:top-[calc(var(--page-header-height)+1rem)] @3xl:col-start-2 @3xl:row-span-full @3xl:self-start"
        >
            <p className="mb-2 text-sm font-semibold">本页目录</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 @3xl:flex-col">
                {items.map(({ id, title }) => (
                    <li key={id}>
                        <button
                            type="button"
                            className="block py-1 text-left text-sm text-muted-foreground hover:text-foreground hover:underline"
                            onClick={() => goTo(id)}
                        >
                            {title}
                        </button>
                    </li>
                ))}
            </ul>
        </nav>
    )
}
