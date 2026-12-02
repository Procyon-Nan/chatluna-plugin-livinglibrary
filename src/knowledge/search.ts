import type { LibraryEntry, SearchHit } from '../shared/contracts.js'
import type { TopicSnapshot } from './topic-index.js'

export function searchTopics(topics: Iterable<TopicSnapshot>, query: string): SearchHit[] {
    const term = query.trim()
    if (!term) return []
    const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')
    const hits: SearchHit[] = []
    for (const topic of topics) {
        if (pattern.test(topic.name ?? topic.id)) hits.push({ topic: topic.id, path: '', kind: 'topic' })
        if (topic.error) continue
        function visit(entries: LibraryEntry[]) {
            for (const { path, name, kind, children } of entries) {
                const content = topic.parsed.get(path)?.content
                const at = content?.search(pattern) ?? -1
                if (content !== undefined && at >= 0) {
                    const start = Math.max(0, at - 32)
                    const end = Math.min(content.length, at + Math.min(term.length, 80) + 48)
                    const excerpt = (start ? '…' : '') + content.slice(start, end).trim() + (end < content.length ? '…' : '')
                    hits.push({ topic: topic.id, path, kind, excerpt })
                } else if (pattern.test(name)) {
                    hits.push({ topic: topic.id, path, kind })
                }
                if (children) visit(children)
            }
        }
        visit(topic.entries)
    }
    return hits
}
