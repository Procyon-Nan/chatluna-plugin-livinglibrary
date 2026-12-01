import { INDEX_FILE } from '../shared/limits.js'
import type { ReadInput, ReadResult } from '../shared/contracts.js'
import type { TopicSnapshot } from './topic-index.js'
import { markdownPath } from './files.js'

const READ_CHARS = 12_000

export function decodeReference(reference: string): { path: string; anchor?: string } {
    const split = reference.indexOf('#')
    const rawPath = split === -1 ? reference : reference.slice(0, split)
    const path = decodeURIComponent(rawPath.replace(/^\.\//, ''))
    const anchor = split === -1 ? undefined : decodeURIComponent(reference.slice(split + 1))
    if (path === INDEX_FILE && anchor) throw new Error('知识集索引请整份读取，超长时使用 offset 续读。')
    return { path, ...(anchor ? { anchor } : {}) }
}

export function readTopic(topic: TopicSnapshot, input: ReadInput): ReadResult {
    if (topic.error || topic.name === null) throw new Error(`知识集索引需要修复：${topic.error}`)
    const { path, anchor } = decodeReference(input.reference)
    if (path !== INDEX_FILE) markdownPath(path)
    const doc = path === INDEX_FILE ? topic.indexDocument : topic.parsed.get(path)
    if (!doc) throw new Error('文档不存在，请重新读取知识集索引。')
    const offset = input.offset ?? 0
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('offset 必须是非负整数。')
    if (offset > 0 && !input.revision) throw new Error('续读时必须提供上次返回的 revision。')
    if (input.revision && input.revision !== doc.revision) throw new Error('文档版本已变化，请重新读取知识集索引。')
    let content = doc.content
    if (anchor) {
        const heading = doc.headings.find((item) => item.anchor === anchor)
        if (!heading) throw new Error('章节不存在，请重新读取知识集索引。')
        content = content.slice(heading.start, heading.end)
    }
    if (offset > content.length) throw new Error('读取位置超出内容范围。')
    let end = Math.min(content.length, offset + READ_CHARS)
    if (end < content.length && /[\uD800-\uDBFF]/.test(content[end - 1]!)) end--
    return {
        topic: topic.name,
        reference: input.reference,
        revision: doc.revision,
        content: content.slice(offset, end),
        offset,
        nextOffset: end < content.length ? end : null,
        totalCharacters: content.length,
    }
}
