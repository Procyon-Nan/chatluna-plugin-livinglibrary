import { INDEX_FILE } from '../shared/limits.js'
import type { ReadInput, ReadResult } from '../shared/contracts.js'
import type { TopicSnapshot } from './topic-index.js'

const READ_CHARS = 12_000

export function decodeReference(reference: string): { path: string; anchor?: string } {
    const split = reference.indexOf('#')
    const rawPath = split === -1 ? reference : reference.slice(0, split)
    let path: string
    let anchor: string | undefined
    try {
        path = decodeURIComponent(rawPath.replace(/^\.\//, ''))
        if (split !== -1) anchor = decodeURIComponent(reference.slice(split + 1))
    } catch {
        throw new Error('Invalid link encoding. Copy the link target from _index.md.')
    }
    if (path === INDEX_FILE && anchor) throw new Error('Use _index.md without a section anchor.')
    return anchor ? { path, anchor } : { path }
}

export function readTopic(topic: TopicSnapshot, input: ReadInput): ReadResult {
    if (topic.error || topic.name === null) throw new Error('Collection index unavailable.')
    const { path, anchor } = decodeReference(input.reference)
    let content = topic.index
    if (path !== INDEX_FILE) {
        const doc = topic.parsed.get(path)
        if (!doc) throw new Error('Document not found. Choose a document link from _index.md.')
        content = doc.content
        if (anchor) {
            const heading = doc.headings.find((item) => item.anchor === anchor)
            if (!heading) throw new Error('Section not found. Choose a section link from _index.md.')
            content = content.slice(heading.start, heading.end)
        }
    }
    const offset = input.offset ?? 0
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('Use a non-negative integer for offset.')
    if (offset > content.length) throw new Error('Offset out of range. Omit offset to read from the start.')
    let end = Math.min(content.length, offset + READ_CHARS)
    if (end < content.length && /[\uD800-\uDBFF]/.test(content[end - 1]!)) end--
    return {
        topic: topic.name,
        reference: input.reference,
        content: content.slice(offset, end),
        offset,
        nextOffset: end < content.length ? end : null,
        totalCharacters: content.length,
    }
}
