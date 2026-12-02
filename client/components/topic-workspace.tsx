import * as React from 'react'
import { createPortal } from 'react-dom'
import { Ellipsis, House, ListTree, PanelLeft, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import {
    Alert,
    AlertDescription,
    AlertTitle,
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    EmptyState,
} from '@chatluna/ui-kit'
import { callAction, toast } from '@chatluna/ui-client/client'
import { INDEX_FILE } from '../../src/shared/limits.js'
import type { LibraryEntry, Topic } from '../../src/shared/contracts.js'
import type { DocumentEditorState } from '../hooks/use-document-editor.js'
import { DocumentEditor } from './document-editor.js'
import { FileTree } from './file-tree.js'
import type { ManagementRequest } from './management-dialogs.js'
import { TopicIndex } from './topic-index.js'
import { UploadDialog } from './upload-dialog.js'

interface Props {
    uploadToolbar: HTMLDivElement | null
    topic: Topic
    selection: { path: string; anchor: string }
    entry: LibraryEntry | undefined
    editor: DocumentEditorState
    busy: boolean
    onHome(): void
    navigate(path: string, anchor?: string): void
    manage(request: ManagementRequest): void
    run(action: () => Promise<void>): Promise<void>
}

export function TopicWorkspace({ uploadToolbar, topic, selection, entry, busy, editor, navigate, onHome, manage, run }: Props) {
    const { path, anchor } = selection
    const index = path === INDEX_FILE
    const showDirectory = !index && entry?.kind !== 'file'
    const [treeOpen, setTreeOpen] = React.useState(showDirectory)
    React.useLayoutEffect(() => setTreeOpen(showDirectory), [selection, showDirectory])

    async function reindex() {
        await callAction('livinglibrary.reindex', { topic: topic.id })
        toast.success('索引已更新。')
    }

    function reader() {
        if (index) return <TopicIndex topic={topic} onOpen={navigate} />
        if (entry?.kind === 'file')
            return (
                <DocumentEditor
                    path={path}
                    anchor={anchor}
                    state={editor}
                    busy={busy}
                    onSave={() => run(editor.save)}
                    onReload={() => {
                        if (editor.dirty) manage({ kind: 'reload', proceed: editor.reload })
                        else void run(editor.reload)
                    }}
                />
            )
        if (entry?.kind === 'directory') return <EmptyState title={entry.name} hint="从目录树中选择文档。" />
        if (path) return <EmptyState title="这个位置已移动或删除" hint="从目录树中选择其他文档。" />
        if (!topic.documents)
            return <EmptyState title="知识集中还没有文档" hint="上传 Markdown 文档或目录后，即可在这里阅读。" />
        return <EmptyState title="选择文档以阅读" hint="从目录树打开文件，或查看知识集索引。" />
    }

    return (
        <section className="ll-workspace" aria-label={topic.name ?? topic.id}>
            {topic.error && (
                <Alert variant="destructive">
                    <AlertTitle>索引更新失败</AlertTitle>
                    <AlertDescription>{topic.error}</AlertDescription>
                </Alert>
            )}
            <div className="ll-split" data-tree-open={treeOpen}>
                <aside className="ll-sidebar" aria-label="文件目录">
                    <UploadDialog topic={topic} busy={busy} run={run}>
                        {(buttons, choose) => (
                            <>
                                <div className="ll-tree-bar">
                                    <Button variant="ghost" size="icon-sm" aria-label="全部知识集" title="返回全部知识集" onClick={onHome}>
                                        <House />
                                    </Button>
                                    <h2 className="ll-collection-name" data-topic-heading={topic.id} title={topic.name ?? topic.id}>
                                        {topic.name ?? topic.id}
                                    </h2>
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        className="ll-tree-toggle"
                                        aria-label="文件目录"
                                        title="文件目录"
                                        aria-controls="ll-tree-panel"
                                        aria-expanded={treeOpen}
                                        onClick={() => setTreeOpen(!treeOpen)}
                                    >
                                        <PanelLeft />
                                    </Button>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger
                                            render={
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    disabled={busy}
                                                    aria-label="知识集操作"
                                                />
                                            }
                                        >
                                            <Ellipsis />
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start">
                                            <DropdownMenuItem onClick={() => manage({ kind: 'rename-topic', topic })}>
                                                <Pencil />
                                                重命名知识集
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => void run(reindex)}>
                                                <RefreshCw />
                                                重建索引
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() => manage({ kind: 'delete-topic', topic })}
                                            >
                                                <Trash2 />
                                                删除知识集
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                                {uploadToolbar && createPortal(buttons, uploadToolbar)}
                                <nav id="ll-tree-panel" className="ll-tree-nav" aria-label="知识集文件">
                                    <Button
                                        variant={index ? 'secondary' : 'ghost'}
                                        size="sm"
                                        className="ll-index-link"
                                        aria-current={index ? 'page' : undefined}
                                        disabled={busy}
                                        onClick={() => navigate(INDEX_FILE)}
                                    >
                                        <ListTree />
                                        知识集索引
                                    </Button>
                                    <FileTree
                                        topic={topic}
                                        selection={selection}
                                        isDirectory={entry?.kind === 'directory'}
                                        busy={busy}
                                        onOpen={navigate}
                                        manage={manage}
                                        choose={choose}
                                    />
                                </nav>
                            </>
                        )}
                    </UploadDialog>
                </aside>
                <section className="ll-reader" aria-label="阅读区">
                    <div key={path} className="ll-reader-body">{reader()}</div>
                </section>
            </div>
        </section>
    )
}
