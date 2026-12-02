import { FileText, Folder } from 'lucide-react'
import { Button, EmptyState } from '@chatluna/ui-kit'
import type { Topic } from '../../src/shared/contracts.js'

const previewLimit = 5

export function TopicList({ topics, onOpen }: { topics: Topic[]; onOpen(id: string, path?: string): void }) {
    if (!topics.length) return <EmptyState title="尚未创建知识集" hint="先创建一个知识集，例如「Linux 系统」，再上传相关文档。" />
    return (
        <section className="ll-catalog" aria-label="知识集">
            {topics.map((topic) => (
                <section key={topic.id} className="ll-collection">
                    <div className="ll-collection-title">
                        <h3 className="ll-collection-name" data-topic-heading={topic.id}>
                            <button type="button" onClick={() => onOpen(topic.id)}>{topic.name ?? topic.id}</button>
                        </h3>
                        <small>{topic.error ? '索引异常' : `${topic.documents} 份文档`}</small>
                    </div>
                    {!topic.error && (
                        <>
                            {topic.entries.length === 0 && <p className="ll-muted">暂无文档或目录</p>}
                            <ul>
                                {topic.entries.slice(0, previewLimit).map((entry) => {
                                    const Icon = entry.kind === 'directory' ? Folder : FileText
                                    return (
                                        <li key={entry.path}>
                                            <Button variant="ghost" size="sm" title={entry.name} onClick={() => onOpen(topic.id, entry.path)}>
                                                <Icon /><span className="ll-truncate">{entry.name}</span>
                                            </Button>
                                        </li>
                                    )
                                })}
                            </ul>
                            {topic.entries.length > previewLimit && (
                                <Button variant="link" size="sm" onClick={() => onOpen(topic.id)}>
                                    查看其余 {topic.entries.length - previewLimit} 项
                                </Button>
                            )}
                        </>
                    )}
                </section>
            ))}
        </section>
    )
}
