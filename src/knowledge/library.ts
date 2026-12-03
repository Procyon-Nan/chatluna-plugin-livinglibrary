import { randomUUID } from 'node:crypto'
import { resolve, join } from 'node:path'
import type { Topic, ReadInput, ReadResult, UploadFile, DocumentContent } from '../shared/contracts.js'
import * as files from './files.js'
import { documentRevision, normalizeDocument } from './markdown.js'
import { buildTopicSnapshot, fileLink, type TopicSnapshot } from './topic-index.js'
import { readTopic } from './reader.js'
import { searchTopics } from './search.js'
import { watchTopics } from './watcher.js'
import { isReadableTopic } from '../shared/catalog.js'

// Bot 写入在队列执行时解析目标，以当前对话的权限为准。
type TopicTarget = string | (() => string)

/** 文件是正文来源；内存快照用于提示词与一致的目录/正文读取。 */
export class Library {
    readonly root: string
    private readonly topics = new Map<string, TopicSnapshot>()
    private readonly listeners = new Set<() => void>()
    private queue: Promise<unknown> = Promise.resolve()
    private stopWatching?: () => void
    private closed = false

    constructor(
        root: string,
        private readonly report: (error: Error) => void = () => {},
    ) {
        this.root = resolve(root)
    }

    async start() {
        for (const id of await files.discoverTopics(this.root)) {
            this.topics.set(id, {
                id,
                name: null,
                entries: [],
                documents: 0,
                index: '',
                error: '知识集尚未加载。',
                parsed: new Map(),
            })
            await this.rebuild(id).catch((error) => this.report(error))
        }
        this.stopWatching = watchTopics(
            this.root,
            (id) => {
                if (!this.topics.has(id) || this.closed) return
                void this.reindex(id).catch((error) => this.report(error))
            },
            this.report,
        )
    }

    async close() {
        this.closed = true
        this.stopWatching?.()
        await this.queue
        this.listeners.clear()
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener)
        return () => {
            this.listeners.delete(listener)
        }
    }

    list(): Topic[] {
        return [...this.topics.values()]
            .map(({ parsed, index, ...topic }) => topic)
            .sort((a, b) => (a.name ?? a.id).localeCompare(b.name ?? b.id, 'zh-CN'))
    }

    search(query: string) {
        return searchTopics(this.topics.values(), query).hits
    }

    searchReadable(query: string, ids: readonly string[], name?: string) {
        const topics = [...this.topics.values()].filter(
            (topic) => isReadableTopic(topic, ids) && (name === undefined || topic.name === name),
        )
        if (name !== undefined && !topics.length) throw new Error('Knowledge collection not found.')
        if (!query.trim()) throw new Error('Enter a keyword to search for.')
        const { hits, total } = searchTopics(topics, query, 50)
        const matches = hits.map(({ topic, kind, path, excerpt }) => ({
            topic: this.get(topic).name,
            kind,
            ...(kind === 'file' && { reference: fileLink(path) }),
            ...(kind === 'directory' && { path }),
            ...(excerpt && { excerpt }),
        }))
        return { matches, total }
    }

    findReadableTopic(ids: readonly string[] | undefined, reference?: string): string | undefined {
        for (const topic of this.topics.values()) {
            if (reference !== undefined && topic.name !== reference) continue
            if (isReadableTopic(topic, ids)) return topic.id
        }
        const byId = reference === undefined ? undefined : this.topics.get(reference)
        if (byId && isReadableTopic(byId, ids)) return byId.id
    }

    private get(id: string): TopicSnapshot {
        const topic = this.topics.get(id)
        if (!topic) throw new Error('知识集不存在，请刷新知识集列表。')
        return topic
    }

    private serial<T>(action: () => Promise<T>): Promise<T> {
        if (this.closed) return Promise.reject(new Error('知识库已停止。'))
        const next = this.queue.then(action)
        this.queue = next.catch(() => {})
        return next
    }

    private changed() {
        for (const listener of this.listeners) listener()
    }

    async createTopic(name: string, grantAccess?: (id: string) => Promise<void>): Promise<string> {
        return this.serial(async () => {
            files.validateName(name)
            this.uniqueName(name)
            const id = randomUUID()
            const folder = join(this.root, id)
            const snapshot = buildTopicSnapshot(id, name, [])
            await files.createTopic(folder, name)
            try {
                await files.writeIndex(folder, snapshot.index)
                await grantAccess?.(id)
            } catch (error) {
                await files.deleteTopic(folder)
                throw error
            }
            this.topics.set(id, snapshot)
            this.changed()
            return id
        })
    }

    private uniqueName(name: string, except?: string) {
        if ([...this.topics.values()].some((t) => t.id !== except && t.name?.toLowerCase() === name.toLowerCase())) {
            throw new Error('同名知识集已存在。')
        }
    }

    async renameTopic(id: string, name: string) {
        return this.serial(async () => {
            files.validateName(name)
            this.uniqueName(name, id)
            const topic = this.get(id)
            await files.writeTopicName(join(this.root, id), name)
            topic.name = name
            await this.rebuild(id)
        })
    }

    async deleteTopic(target: TopicTarget) {
        return this.serial(async () => {
            const id = typeof target === 'string' ? target : target()
            this.get(id)
            await files.deleteTopic(join(this.root, id))
            this.topics.delete(id)
            this.changed()
        })
    }

    private mutate(target: TopicTarget, action: (root: string) => Promise<void>) {
        return this.serial(async () => {
            const id = typeof target === 'string' ? target : target()
            this.get(id)
            try {
                await action(join(this.root, id))
            } finally {
                await this.rebuild(id)
            }
        })
    }

    mkdir(id: string, path: string, folder = '') {
        return this.mutate(id, (root) => files.mkdir(root, path, folder))
    }

    upload(target: TopicTarget, folder: string, documents: UploadFile[], overwrite = false) {
        return this.mutate(target, (root) => files.upload(root, folder, documents, overwrite))
    }

    move(target: TopicTarget, from: string, to: string) {
        return this.mutate(target, (root) => files.move(root, from, to))
    }

    remove(target: TopicTarget, path: string) {
        return this.mutate(target, (root) => files.remove(root, path))
    }

    save(id: string, path: string, content: string, revision: string) {
        return this.edit(id, path, (current) => {
            if (documentRevision(current) !== revision) throw new Error('文档已发生变化，请重新打开后再编辑。')
            return content
        })
    }

    edit(target: TopicTarget, path: string, update: (current: string) => string) {
        return this.mutate(target, async (root) => {
            const current = normalizeDocument(await files.readDocument(root, path))
            await files.saveDocument(root, path, update(current))
        })
    }

    reindex(id: string): Promise<void> {
        return this.serial(() => this.rebuild(id))
    }

    private async rebuild(id: string) {
        const topic = this.get(id)
        let name: string | null = null
        try {
            const root = join(this.root, id)
            const candidate = await files.readTopicName(root)
            this.uniqueName(candidate, id)
            name = candidate
            const snapshot = buildTopicSnapshot(id, name, await files.scanTopic(root))
            await files.writeIndex(root, snapshot.index)
            this.topics.set(id, snapshot)
        } catch (error) {
            topic.name = name
            topic.error = error instanceof Error ? error.message : String(error)
            throw error
        } finally {
            this.changed()
        }
    }

    read(input: ReadInput): ReadResult {
        return readTopic(this.get(input.topic), input)
    }

    document(id: string, path: string): DocumentContent {
        const topic = this.get(id)
        if (topic.error) throw new Error(topic.error)
        const doc = topic.parsed.get(files.markdownPath(path))
        if (!doc) throw new Error('文档不存在。')
        return { content: doc.content, revision: doc.revision, headings: doc.headings }
    }
}
