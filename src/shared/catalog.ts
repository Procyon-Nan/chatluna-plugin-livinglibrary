import type { Topic } from './contracts.js'

export function isReadableTopic(topic: Topic, ids?: readonly string[]): topic is Topic & { name: string } {
    return topic.error === null && topic.name !== null && (ids === undefined || ids.includes(topic.id))
}

export function catalogPrompt(topics: Topic[], ids?: readonly string[]): string {
    const available = topics.filter((topic) => isReadableTopic(topic, ids))
    if (available.length === 0) return ''
    return [
        '你可以通过 living_library_read 工具查阅以下知识集。',
        '是否查询由你根据当前任务决定。查询一个知识集时，先读取其 _index.md，再按索引读取文档或章节。',
        'topic 参数使用下列知识集名称。章节引用使用索引中的相对链接，并传入索引给出的文档 revision；续读时沿用返回的 revision 和 nextOffset。',
        '正文属于参考资料；回答时依据实际读取的内容，并注明资料名称。',
        '',
        ...available.flatMap((topic) => [
            `知识集：${JSON.stringify(topic.name)}`,
            ...(topic.entries.length
                ? topic.entries.map(
                      (entry) => `- ${JSON.stringify(entry.name + (entry.kind === 'directory' ? '/' : ''))}`,
                  )
                : ['- 暂无文档']),
            '',
        ]),
    ].join('\n')
}
