import type { Topic, LibraryEntry, DocumentContent } from '../shared/contracts.js'
import type { SourceEntry } from './files.js'
import { parseDocument } from './markdown.js'

export interface TopicSnapshot extends Topic {
    index: string
    parsed: Map<string, DocumentContent>
}

/** 从一次文件扫描构建完整快照；由 Library 写入索引并发布。 */
export function buildTopicSnapshot(id: string, name: string, sources: SourceEntry[]): TopicSnapshot {
    const parsed = new Map<string, DocumentContent>()
    function visit(nodes: SourceEntry[]): LibraryEntry[] {
        return nodes.map((node) => {
            if (node.kind === 'directory') return { ...node, children: visit(node.children) }
            const doc = parseDocument(node.content)
            parsed.set(node.path, doc)
            return { name: node.name, path: node.path, kind: 'file', headings: doc.headings, revision: doc.revision }
        })
    }
    const entries = visit(sources)
    return {
        id,
        name,
        entries,
        documents: parsed.size,
        index: renderIndex(name, entries),
        error: null,
        parsed,
    }
}

function markdownLabel(text: string): string {
    return text.replace(/[\\`*_[\]<>]/g, '\\$&').replace(/[\r\n]/g, ' ')
}

export function fileLink(path: string, anchor?: string): string {
    const file = path.replace(/[%#?()[\]<>\\\s]/g, (char) =>
        encodeURIComponent(char).replace(/[()]/g, (symbol) => `%${symbol.charCodeAt(0).toString(16).toUpperCase()}`),
    )
    return `./${file}${anchor ? `#${anchor}` : ''}`
}

function renderIndex(name: string, entries: LibraryEntry[]): string {
    const lines = [`# ${markdownLabel(name)}`, '']
    function visit(nodes: LibraryEntry[], depth: number) {
        for (const node of nodes) {
            const indent = '    '.repeat(depth)
            if (node.kind === 'directory') {
                lines.push(`${indent}- ${markdownLabel(node.name)}/`)
                visit(node.children!, depth + 1)
                continue
            }
            lines.push(`${indent}- [${markdownLabel(node.name)}](${fileLink(node.path)})`)
            let hasParent = false
            for (const heading of node.headings ?? []) {
                if (heading.level === 1) hasParent = true
                const headingIndent = '    '.repeat(depth + 1 + (heading.level === 2 && hasParent ? 1 : 0))
                lines.push(
                    `${headingIndent}- [${markdownLabel(heading.title)}](${fileLink(node.path, heading.anchor)})`,
                )
            }
        }
    }
    visit(entries, 0)
    if (entries.length === 0) lines.push('No documents.')
    return lines.join('\n') + '\n'
}
