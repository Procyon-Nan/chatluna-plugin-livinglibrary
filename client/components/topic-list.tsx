import * as React from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Button, EmptyState, SearchBox } from '@chatluna/ui-kit'
import type { Topic } from '../../src/shared/contracts.js'

export function TopicList({ topics, onOpen }: { topics: Topic[]; onOpen(id: string): void }) {
    const [query, setQuery] = React.useState('')
    const search = query.trim().toLowerCase()
    const matches = topics.filter((topic) => (topic.name ?? topic.id).toLowerCase().includes(search))
    return (
        <section aria-label="知识集">
            <SearchBox value={query} onChange={setQuery} placeholder="查找知识集" clearLabel="清除搜索" />
            <ul className="ll-topics">
                {matches.map((topic) => (
                    <li key={topic.id}>
                        <Button variant="ghost" className="ll-topic-row" onClick={() => onOpen(topic.id)}>
                            <BookOpen />
                            <span className="ll-truncate">{topic.name ?? topic.id}</span>
                            <small>{topic.error ? '索引异常' : `${topic.documents} 份文档`}</small>
                            <ChevronRight />
                        </Button>
                    </li>
                ))}
            </ul>
            {!matches.length && <EmptyState title="没有匹配的知识集" />}
        </section>
    )
}
