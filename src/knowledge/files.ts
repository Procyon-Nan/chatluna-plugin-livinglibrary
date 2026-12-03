import { randomUUID } from 'node:crypto'
import * as fs from 'node:fs/promises'
import { resolve, join, dirname, relative, sep } from 'node:path'
import { INDEX_FILE, MAX_FILE_BYTES, MAX_UPLOAD_FILES, MAX_UPLOAD_BYTES } from '../shared/limits.js'
import type { UploadFile } from '../shared/contracts.js'

export function validateName(name: string): string {
    if (
        !name ||
        name !== name.trim() ||
        name.length > 120 ||
        /[\x00-\x1f<>:"/\\|?*]/.test(name) ||
        name.startsWith('.') ||
        /[. ]$/.test(name) ||
        /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name)
    ) {
        throw new Error('名称不能为空，不能包含路径分隔符、控制字符或系统保留名称。')
    }
    if (name.toLowerCase() === INDEX_FILE) throw new Error('_index.md 由插件维护，请使用其他名称。')
    return name
}

export function validatePath(path: string, allowRoot = false): string {
    if (allowRoot && path === '') return path
    if (path.length > 1000) throw new Error('目录路径过长。')
    path.split('/').forEach(validateName)
    return path
}

export function markdownPath(path: string): string {
    validatePath(path)
    if (!path.toLowerCase().endsWith('.md')) throw new Error('请上传 .md 格式的 Markdown 文档。')
    return path
}

function validateContent(content: string) {
    if (content.includes('\0')) throw new Error('Markdown 文档不能包含 NUL 字符。')
    if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) throw new Error('单份 Markdown 文档最大为 2 MiB。')
}

async function exists(path: string): Promise<boolean> {
    try {
        await fs.lstat(path)
        return true
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
        throw error
    }
}

async function writeAtomic(path: string, content: string) {
    const temporary = join(dirname(path), `.livinglibrary-${randomUUID()}.tmp`)
    try {
        await fs.writeFile(temporary, content, { flag: 'wx' })
        await fs.rename(temporary, path)
    } finally {
        await fs.rm(temporary, { force: true })
    }
}

async function withParentDirectory(target: string, write: () => Promise<void>) {
    let directory = dirname(target)
    const created = await fs.mkdir(directory, { recursive: true })
    try {
        await write()
    } catch (error) {
        if (created) {
            // 只撤回本次创建且仍为空的目录。
            for (;;) {
                try {
                    await fs.rmdir(directory)
                } catch (cleanup) {
                    if (['ENOTEMPTY', 'EEXIST'].includes((cleanup as NodeJS.ErrnoException).code ?? '')) break
                    throw cleanup
                }
                if (directory === created) break
                directory = dirname(directory)
            }
        }
        throw error
    }
}

/** 每个路径分量都位于主题内，并拒绝通过符号链接访问外部文件。 */
async function resolvePath(root: string, path: string, allowRoot = false): Promise<string> {
    validatePath(path, allowRoot)
    const destination = resolve(root, path)
    const rel = relative(root, destination)
    if (rel.startsWith(`..${sep}`) || rel === '..') throw new Error('路径超出知识集。')
    let current = root
    for (const part of ['', ...path.split('/').filter(Boolean)]) {
        current = join(current, part)
        try {
            if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('知识目录不支持符号链接。')
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        }
    }
    return destination
}

export async function discoverTopics(root: string): Promise<string[]> {
    await fs.mkdir(root, { recursive: true })
    const topics = []
    for (const entry of await fs.readdir(root, { withFileTypes: true })) {
        if (!entry.isDirectory() || !/^[0-9a-f-]{36}$/.test(entry.name)) continue
        topics.push(entry.name)
    }
    return topics
}

export async function createTopic(root: string, name: string) {
    const staging = join(dirname(root), `.livinglibrary-topic-${randomUUID()}`)
    await fs.mkdir(staging)
    try {
        await writeTopicName(staging, name)
        await fs.rename(staging, root)
    } finally {
        await fs.rm(staging, { recursive: true, force: true })
    }
}

export async function readTopicName(root: string): Promise<string> {
    const metadata = join(root, '.topic.json')
    try {
        await resolvePath(root, '', true)
        const value: unknown = JSON.parse(await fs.readFile(metadata, 'utf8'))
        if (!value || typeof value !== 'object' || !('name' in value) || typeof value.name !== 'string') {
            throw new Error('知识集名称必须是字符串。')
        }
        return validateName(value.name)
    } catch (error) {
        throw new Error(`${metadata}：${error instanceof Error ? error.message : String(error)}`, { cause: error })
    }
}

export async function writeTopicName(root: string, name: string) {
    await resolvePath(root, '', true)
    await writeAtomic(join(root, '.topic.json'), JSON.stringify({ name }, null, 2) + '\n')
}

export async function deleteTopic(root: string) {
    await fs.rm(await resolvePath(root, '', true), { recursive: true })
}

export async function readDocument(root: string, path: string) {
    const absolute = await resolvePath(root, markdownPath(path))
    if ((await fs.stat(absolute)).size > MAX_FILE_BYTES) throw new Error(`文档超过 2 MiB：${path}`)
    const content = new TextDecoder('utf-8', { fatal: true }).decode(await fs.readFile(absolute))
    validateContent(content)
    return content
}

export async function saveDocument(root: string, path: string, content: string) {
    validateContent(content)
    await writeAtomic(await resolvePath(root, markdownPath(path)), content)
}

export async function writeIndex(root: string, content: string) {
    await resolvePath(root, '', true)
    await writeAtomic(join(root, INDEX_FILE), content)
}

export type SourceEntry =
    | { kind: 'directory'; name: string; path: string; children: SourceEntry[] }
    | { kind: 'file'; name: string; path: string; content: string }

export async function scanTopic(root: string): Promise<SourceEntry[]> {
    await resolvePath(root, '', true)
    async function walk(folder: string): Promise<SourceEntry[]> {
        const result: SourceEntry[] = []
        for (const entry of await fs.readdir(join(root, folder), { withFileTypes: true })) {
            if (entry.name.startsWith('.') || entry.name.toLowerCase() === INDEX_FILE) continue
            const path = folder ? `${folder}/${entry.name}` : entry.name
            validatePath(path)
            if (entry.isSymbolicLink()) throw new Error(`知识目录包含符号链接：${path}`)
            if (entry.isDirectory())
                result.push({ name: entry.name, path, kind: 'directory', children: await walk(path) })
            else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
                result.push({ name: entry.name, path, kind: 'file', content: await readDocument(root, path) })
            }
        }
        return result.sort(
            (a, b) =>
                Number(b.kind === 'directory') - Number(a.kind === 'directory') ||
                a.name.localeCompare(b.name, 'zh-CN'),
        )
    }
    return walk('')
}

async function requireFolder(root: string, folder: string) {
    const path = await resolvePath(root, folder, true)
    try {
        if ((await fs.stat(path)).isDirectory()) return
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    throw new Error('目标目录已移动或删除，请重新选择。')
}

export async function mkdir(root: string, path: string, folder = '') {
    await requireFolder(root, folder)
    const target = await resolvePath(root, folder ? `${folder}/${path}` : path)
    if (await exists(target)) throw new Error('该路径已经存在。')
    await fs.mkdir(target, { recursive: true })
}

export async function upload(root: string, folder: string, files: UploadFile[], overwrite = false) {
    await requireFolder(root, folder)
    if (files.length === 0 || files.length > MAX_UPLOAD_FILES) throw new Error('每次上传 1 至 100 份文档。')
    if (files.reduce((size, file) => size + Buffer.byteLength(file.content), 0) > MAX_UPLOAD_BYTES) {
        throw new Error('每批上传文档总大小不能超过 10 MiB。')
    }
    const targets: { path: string; content: string }[] = []
    const seen = new Set<string>()
    for (const file of files) {
        markdownPath(file.path)
        validateContent(file.content)
        const target = await resolvePath(root, folder ? `${folder}/${file.path}` : file.path)
        const key = target.toLowerCase()
        if (seen.has(key)) throw new Error(`上传批次中存在同名路径：${file.path}`)
        seen.add(key)
        if (await exists(target)) {
            if (!overwrite) throw new Error(`文档已存在：${file.path}。需要替换时请勾选“覆盖同名文档”。`)
            if (!(await fs.lstat(target)).isFile()) throw new Error(`目标路径是目录：${file.path}`)
        }
        targets.push({ path: target, content: file.content })
    }
    for (const target of targets) {
        await withParentDirectory(target.path, () => writeAtomic(target.path, target.content))
    }
}

export async function move(root: string, from: string, to: string) {
    const source = await resolvePath(root, from)
    const target = await resolvePath(root, to)
    const stat = await fs.lstat(source)
    if (stat.isFile()) markdownPath(to)
    if (source === target) return
    if (target.startsWith(source + sep)) throw new Error('不能把目录移动到其自身内部。')
    if (await exists(target)) throw new Error('目标路径已经存在。')
    await withParentDirectory(target, () => fs.rename(source, target))
}

export async function remove(root: string, path: string) {
    const target = await resolvePath(root, path)
    await fs.rm(target, { recursive: true })
}
