export interface EditorDraft {
    revision: string
    content: string
}

// 路由卸载后仍保留内存中的草稿；sessionStorage 负责同标签页刷新后的恢复。
const drafts = new Map<string, EditorDraft>()
const keyOf = (topic: string, path: string) => `livinglibrary.draft:${JSON.stringify([topic, path])}`

export function readDraft(topic: string, path: string): EditorDraft | undefined {
    const key = keyOf(topic, path)
    const cached = drafts.get(key)
    if (cached) return cached
    const stored = sessionStorage.getItem(key)
    if (stored === null) return undefined
    const value: unknown = JSON.parse(stored)
    if (
        !value ||
        typeof value !== 'object' ||
        !('revision' in value) ||
        typeof value.revision !== 'string' ||
        !('content' in value) ||
        typeof value.content !== 'string'
    ) {
        throw new Error('本地草稿格式无效。')
    }
    const draft = { revision: value.revision, content: value.content }
    drafts.set(key, draft)
    return draft
}

export function writeDraft(topic: string, path: string, draft: EditorDraft) {
    const key = keyOf(topic, path)
    drafts.set(key, draft)
    sessionStorage.setItem(key, JSON.stringify(draft))
}

export function clearDraft(topic: string, path: string) {
    const key = keyOf(topic, path)
    sessionStorage.removeItem(key)
    drafts.delete(key)
}
