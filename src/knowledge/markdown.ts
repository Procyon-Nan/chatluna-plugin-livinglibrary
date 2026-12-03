import { createHash } from 'node:crypto'
import { Lexer, type Token } from 'marked'
import type { Heading, DocumentContent } from '../shared/contracts.js'

function headingText(tokens: Token[]): string {
    return tokens
        .map((token) => {
            if (token.type === 'html') return ''
            if ('tokens' in token && Array.isArray(token.tokens)) return headingText(token.tokens)
            return 'text' in token ? String(token.text) : token.raw
        })
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
}

export function normalizeDocument(source: string) {
    return source.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '')
}

export function documentRevision(content: string) {
    return createHash('sha256').update(content).digest('hex').slice(0, 16)
}

/** 仅索引文档顶层的 H1/H2；围栏、列表与引用中的文字由 Markdown 解析器区分。 */
export function parseDocument(source: string): DocumentContent {
    const content = normalizeDocument(source)
    // YAML 文件头保留在正文里，但不作为 Setext 标题进入目录。
    const frontmatter = /^---\n[\s\S]*?\n(?:---|\.\.\.)(?:\n|$)/.exec(content)?.[0] ?? ''
    let offset = frontmatter.length
    let line = frontmatter.split('\n').length
    const headings: Heading[] = []
    const parents: Heading[] = []
    const anchors = new Set<string>()
    const suffixes = new Map<string, number>()
    for (const token of Lexer.lex(content.slice(offset))) {
        if (token.type === 'heading') {
            const title = headingText(token.tokens ?? Lexer.lexInline(token.text))
            const base =
                title
                    .toLowerCase()
                    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
                    .replace(/\s+/g, '-') || 'section'
            let anchor = base
            let suffix = suffixes.get(base) ?? 0
            while (anchors.has(anchor)) anchor = `${base}-${++suffix}`
            suffixes.set(base, suffix)
            anchors.add(anchor)
            if (token.depth <= 2) {
                while (parents.length && parents.at(-1)!.level >= token.depth) parents.pop()!.end = offset
                const heading: Heading = {
                    title,
                    level: token.depth as 1 | 2,
                    anchor,
                    start: offset,
                    titleEnd: offset + token.raw.trimEnd().length,
                    end: content.length,
                    line,
                }
                headings.push(heading)
                parents.push(heading)
            }
        }
        offset += token.raw.length
        line += token.raw.split('\n').length - 1
    }
    return { content, headings, revision: documentRevision(content) }
}
