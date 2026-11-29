import { BookOpen } from 'lucide-react'
import type { Topic } from '../../src/shared/contracts.js'

interface Props {
    topics: Topic[]
    selected: string | undefined
    busy: boolean
    ready: boolean
    onSelect(id: string): void
}

export function TopicSidebar({ topics, selected, busy, ready, onSelect }: Props) {
    return (
        <aside className="ll-topics" aria-label="知识主题">
            <div className="ll-label">
                知识主题 <span>{topics.length}</span>
            </div>
            {topics.map((item) => (
                <button
                    key={item.id}
                    type="button"
                    className={`ll-topic ${item.id === selected ? 'is-active' : ''}`}
                    onClick={() => onSelect(item.id)}
                    disabled={busy}
                    aria-current={item.id === selected ? 'page' : undefined}
                >
                    <BookOpen size={17} />
                    <span>
                        {item.name ?? item.id}
                        <small>
                            {item.documents} 份文档{item.error ? ' · 索引异常' : ''}
                        </small>
                    </span>
                </button>
            ))}
            {topics.length === 0 && ready && <p className="ll-muted">创建第一个主题，开始收集知识。</p>}
            <div className="ll-sidebar-note">所有 Bot 共用这些知识主题。查询时先看主题索引，再按需读取正文。</div>
        </aside>
    )
}
