import type { DocumentContent, LibraryEntry, SearchHit } from '../shared/contracts.js'
import type { TopicSnapshot } from './topic-index.js'

const CONTEXT_CHARS = 100

function excerptFor({ content, headings }: DocumentContent, at: number, matchEnd: number): string {
    const heading = headings.findLast(({ start }) => start <= at)
    const sectionStart = heading?.start ?? 0
    const sectionEnd = Math.max(matchEnd, heading?.end ?? headings[0]?.start ?? content.length)
    let start = Math.max(sectionStart, at - CONTEXT_CHARS)
    if (heading && start < heading.titleEnd) start = heading.start
    const after = Math.max(matchEnd, heading?.titleEnd ?? 0)
    let end = Math.min(sectionEnd, after + CONTEXT_CHARS)
    // UTF-16 切点落在代理对中间时，保留完整字符。
    if (start > sectionStart && /[\uDC00-\uDFFF]/.test(content[start]!)) start--
    if (end < sectionEnd && /[\uDC00-\uDFFF]/.test(content[end]!)) end++
    return (start > sectionStart ? '…' : '') + content.slice(start, end).trim() + (end < sectionEnd ? '…' : '')
}

export function searchTopics(topics: Iterable<TopicSnapshot>, query: string, limit = Infinity) {
    const term = query.trim()
    const hits: SearchHit[] = []
    let total = 0
    if (!term) return { hits, total }
    const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')
    for (const topic of topics) {
        function collect(name: string, path: string, kind: SearchHit['kind'], doc?: DocumentContent) {
            const match = doc && pattern.exec(doc.content)
            if (!match && !pattern.test(name)) return
            total++
            if (hits.length >= limit) return
            const hit: SearchHit = { topic: topic.id, path, kind }
            if (doc && match) hit.excerpt = excerptFor(doc, match.index, match.index + match[0].length)
            hits.push(hit)
        }
        collect(topic.name ?? topic.id, '', 'topic')
        if (topic.error) continue
        function visit(entries: LibraryEntry[]) {
            for (const { path, name, kind, children } of entries) {
                collect(name, path, kind, topic.parsed.get(path))
                if (children) visit(children)
            }
        }
        visit(topic.entries)
    }
    return { hits, total }
}
