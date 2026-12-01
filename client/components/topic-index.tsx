import { ChevronRight, FileText, Folder } from 'lucide-react'
import { Button, EmptyState } from '@chatluna/ui-kit'
import type { LibraryEntry, Topic } from '../../src/shared/contracts.js'
import { INDEX_FILE } from '../../src/shared/limits.js'

function IndexEntries({ entries, onOpen }: { entries: LibraryEntry[]; onOpen(path: string): void }) {
    return (
        <ul className="ll-index-tree">
            {entries.map((entry) => (
                <li key={entry.path}>
                    {entry.kind === 'directory' ? (
                        <details open>
                            <summary>
                                <ChevronRight />
                                <Folder />
                                {entry.name}
                            </summary>
                            <IndexEntries entries={entry.children ?? []} onOpen={onOpen} />
                        </details>
                    ) : (
                        <>
                            <Button variant="link" onClick={() => onOpen(entry.path)}>
                                <FileText />
                                {entry.name}
                            </Button>
                            {!!entry.headings?.length && (
                                <ul className="ll-index-headings">
                                    {entry.headings.map((heading) => (
                                        <li key={heading.anchor} data-level={heading.level}>
                                            {heading.title}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </li>
            ))}
        </ul>
    )
}

export function TopicIndex({ topic, onOpen }: { topic: Topic; onOpen(path: string): void }) {
    if (!topic.entries.length)
        return <EmptyState title="暂无索引条目" hint="导入文档后，这里会列出文件路径和一、二级标题。" />
    return (
        <div className="ll-index">
            <h2 className="ll-section-label">知识集索引</h2>
            <IndexEntries entries={topic.entries} onOpen={onOpen} />
            <details className="ll-source">
                <summary>查看 {INDEX_FILE} 原文</summary>
                <pre>{topic.index}</pre>
            </details>
        </div>
    )
}
