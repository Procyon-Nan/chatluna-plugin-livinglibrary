import * as React from 'react'
import { ArrowLeft, Folder, FileText, Pencil, Trash2, Upload } from 'lucide-react'
import { Button } from '@chatluna/ui-kit'
import type { LibraryEntry, Topic } from '../../src/shared/contracts.js'

export const parentOf = (path: string) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '')

export function findEntry(entries: LibraryEntry[], path: string): LibraryEntry | undefined {
    for (const entry of entries) {
        if (entry.path === path) return entry
        const child = entry.children && findEntry(entry.children, path)
        if (child) return child
    }
}

interface Props {
    topic: Topic
    path: string
    busy: boolean
    onNavigate(path: string): void
    onMove(entry: LibraryEntry): void
    onRemove(entry: LibraryEntry): void
    children: React.ReactNode
}

export function FileBrowser({ topic, path, busy, onNavigate, onMove, onRemove, children }: Props) {
    const entry = path ? findEntry(topic.entries, path) : undefined
    const entries = path ? (entry?.children ?? []) : topic.entries
    function content() {
        if (entry?.kind === 'file') return children
        if (path && !entry) return <p className="ll-error">该位置已移动或删除，请返回主题根目录。</p>
        return (
            <div className="ll-files">
                {entries.map((item) => (
                    <div className="ll-file-row" key={item.path}>
                        <button
                            type="button"
                            className="ll-file-open"
                            disabled={busy}
                            onClick={() => onNavigate(item.path)}
                        >
                            {item.kind === 'directory' ? <Folder size={20} /> : <FileText size={20} />}
                            <span>
                                {item.name}
                                <small>
                                    {item.kind === 'directory'
                                        ? `${item.children?.length ?? 0} 项内容`
                                        : `${item.headings?.length ?? 0} 个标题`}
                                </small>
                            </span>
                        </button>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`移动或重命名 ${item.name}`}
                            disabled={busy}
                            onClick={() => onMove(item)}
                        >
                            <Pencil />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`删除 ${item.name}`}
                            disabled={busy}
                            onClick={() => onRemove(item)}
                        >
                            <Trash2 />
                        </Button>
                    </div>
                ))}
                {entries.length === 0 && (
                    <div className="ll-empty">
                        <Upload size={30} />
                        <h3>把文档放到这里</h3>
                        <p>拖入 Markdown 文件，或点击“上传文档”。</p>
                        <p className="ll-muted">单份最大 2 MiB，每批总计 10 MiB。</p>
                    </div>
                )}
            </div>
        )
    }
    return (
        <>
            <nav className="ll-breadcrumb" aria-label="当前位置">
                {path && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="上一级"
                        disabled={busy}
                        onClick={() => onNavigate(parentOf(path))}
                    >
                        <ArrowLeft />
                    </Button>
                )}
                <button type="button" onClick={() => onNavigate('')} disabled={busy}>
                    {topic.name ?? topic.id}
                </button>
                {path
                    .split('/')
                    .filter(Boolean)
                    .map((part, i, all) => (
                        <React.Fragment key={i}>
                            <span>/</span>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => onNavigate(all.slice(0, i + 1).join('/'))}
                            >
                                {part}
                            </button>
                        </React.Fragment>
                    ))}
            </nav>
            {content()}
        </>
    )
}
