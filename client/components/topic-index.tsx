import { ChevronRight } from 'lucide-react'
import { EmptyState } from '@chatluna/ui-kit'
import type { Heading, LibraryEntry, Topic } from '../../src/shared/contracts.js'

function ChapterList({ headings, onJump }: { headings: Heading[]; onJump(anchor: string): void }) {
    const chapters: { heading: Heading; children: Heading[] }[] = []
    for (const heading of headings) {
        const previous = chapters.at(-1)
        if (heading.level === 2 && previous?.heading.level === 1) previous.children.push(heading)
        else chapters.push({ heading, children: [] })
    }
    return (
        <ul className="ll-index-chapters">
            {chapters.map(({ heading, children }) => (
                <li key={heading.anchor}>
                    <button type="button" onClick={() => onJump(heading.anchor)}>{heading.title}</button>
                    {children.length > 0 && (
                        <ul>
                            {children.map((child) => (
                                <li key={child.anchor}>
                                    <button type="button" onClick={() => onJump(child.anchor)}>{child.title}</button>
                                </li>
                            ))}
                        </ul>
                    )}
                </li>
            ))}
        </ul>
    )
}

function IndexEntries({ entries, onOpen }: { entries: LibraryEntry[]; onOpen(path: string, anchor?: string): void }) {
    return (
        <ul className="ll-index-entries">
            {entries.map((entry) => (
                <li key={entry.path}>
                    {entry.kind === 'directory' ? (
                        <details open>
                            <summary>
                                {entry.name}/<ChevronRight aria-hidden="true" />
                            </summary>
                            <IndexEntries entries={entry.children ?? []} onOpen={onOpen} />
                        </details>
                    ) : (
                        <>
                            <button type="button" onClick={() => onOpen(entry.path)}>
                                {entry.name}
                            </button>
                            {!!entry.headings?.length && <ChapterList headings={entry.headings} onJump={(anchor) => onOpen(entry.path, anchor)} />}
                        </>
                    )}
                </li>
            ))}
        </ul>
    )
}

export function TopicIndex({ topic, onOpen }: { topic: Topic; onOpen(path: string, anchor?: string): void }) {
    if (!topic.entries.length)
        return <EmptyState title="暂无索引条目" hint="导入文档后，这里会列出文件路径和一、二级标题。" />
    return (
        <section className="ll-index" aria-label="知识集索引">
            <h2 className="ll-collection-name">{topic.name ?? topic.id}</h2>
            <IndexEntries entries={topic.entries} onOpen={onOpen} />
        </section>
    )
}
