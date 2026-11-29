import * as React from 'react'
import { BookOpen, FolderPlus, Plus, Pencil, Trash2, RefreshCw, ListTree } from 'lucide-react'
import { Button, PageHeader } from '@chatluna/ui-kit'
import { apiErrorMessage, callAction, toast, useLive } from '@chatluna/ui-client/client'
import type {} from '../src/shared/webui.js'
import { TopicSidebar } from './components/topic-sidebar.js'
import { FileBrowser, findEntry, parentOf } from './components/file-browser.js'
import { DocumentEditor } from './components/document-editor.js'
import { TopicIndex } from './components/topic-index.js'
import { UploadDialog } from './components/upload-dialog.js'
import { ManagementDialogs, type ManagementRequest } from './components/management-dialogs.js'
import { useDocumentEditor } from './hooks/use-document-editor.js'

export function LibraryPage() {
    const live = useLive('livinglibrary.topics')
    const topics = live.data ?? []
    const [selected, setSelected] = React.useState('')
    const [path, setPath] = React.useState('')
    const [index, setIndex] = React.useState(false)
    const [busy, setBusy] = React.useState(false)
    const [request, setRequest] = React.useState<ManagementRequest | null>(null)
    const topic = topics.find((item) => item.id === selected) ?? topics[0]
    const entry = topic && path ? findEntry(topic.entries, path) : undefined
    const folder = entry?.kind === 'file' ? parentOf(path) : path
    const editor = useDocumentEditor(topic?.id, entry?.kind === 'file' && !index ? path : undefined, entry?.revision)

    async function run(action: () => Promise<void>) {
        setBusy(true)
        try {
            await action()
        } catch (error) {
            toast.error(apiErrorMessage(error))
        } finally {
            setBusy(false)
        }
    }

    function go(nextTopic: string, nextPath = '', showIndex = false) {
        setSelected(nextTopic)
        setPath(nextPath)
        setIndex(showIndex)
    }

    function guard(action: () => void) {
        if (!editor.dirty) return action()
        setRequest({
            kind: 'discard',
            proceed: () => {
                editor.discard()
                action()
            },
        })
    }

    function navigate(nextTopic: string, nextPath = '', showIndex = false) {
        guard(() => go(nextTopic, nextPath, showIndex))
    }

    function createTopic() {
        guard(() => setRequest({ kind: 'create-topic' }))
    }

    function renderTopic(uploadButtons: React.ReactNode) {
        if (!topic)
            return (
                <div className="ll-empty">
                    <BookOpen size={36} />
                    <h2>让资料成为可查阅的知识</h2>
                    <p>新建主题后，将 Markdown 文档放进来。</p>
                    <Button onClick={createTopic}>新建知识主题</Button>
                </div>
            )
        return (
            <>
                <div className="ll-topic-header">
                    <div>
                        <h2>{topic.name ?? topic.id}</h2>
                        <p>{topic.documents} 份文档 · 自动索引至二级标题</p>
                    </div>
                    <div className="ll-actions">
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="重命名主题"
                            disabled={busy}
                            onClick={() => setRequest({ kind: 'rename-topic', topic })}
                        >
                            <Pencil />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="删除主题"
                            disabled={busy}
                            onClick={() => setRequest({ kind: 'delete-topic', topic })}
                        >
                            <Trash2 />
                        </Button>
                    </div>
                </div>
                {topic.error && (
                    <p className="ll-error" role="alert">
                        索引更新失败：{topic.error}
                    </p>
                )}
                <div className="ll-toolbar">
                    <Button
                        variant={index ? 'secondary' : 'outline'}
                        onClick={() => navigate(topic.id, '', !index)}
                        disabled={busy}
                    >
                        <ListTree />
                        {index ? '返回文档' : '查看主题索引'}
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => setRequest({ kind: 'create-folder', topic, folder })}
                        disabled={busy || index}
                    >
                        <FolderPlus />
                        新建目录
                    </Button>
                    {uploadButtons}
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="重建索引"
                        disabled={busy}
                        onClick={() =>
                            void run(async () => {
                                await callAction('livinglibrary.reindex', { topic: topic.id })
                                toast.success('索引已更新。')
                            })
                        }
                    >
                        <RefreshCw />
                    </Button>
                </div>
                {index ? (
                    <TopicIndex content={topic.index} />
                ) : (
                    <FileBrowser
                        topic={topic}
                        path={path}
                        busy={busy}
                        onNavigate={(path) => navigate(topic.id, path)}
                        onMove={(entry) => setRequest({ kind: 'move', topic, entry })}
                        onRemove={(entry) => setRequest({ kind: 'delete-entry', topic, entry })}
                    >
                        <DocumentEditor
                            state={editor}
                            busy={busy}
                            onSave={() => run(editor.save)}
                            onReload={() => {
                                if (editor.dirty) setRequest({ kind: 'reload', proceed: editor.reload })
                                else void run(editor.reload)
                            }}
                        />
                    </FileBrowser>
                )}
            </>
        )
    }

    return (
        <div className="ll-page">
            <PageHeader
                title="知识库"
                description="选择知识主题，上传 Markdown 文档。目录与章节索引自动维护。"
                actions={
                    <Button onClick={createTopic} disabled={busy}>
                        <Plus />
                        新建主题
                    </Button>
                }
            />
            {live.status === 'loading' && <p role="status">正在加载知识主题…</p>}
            {(live.error || live.status === 'offline') && (
                <p className="ll-error" role="alert">
                    {live.error ?? '连接已断开，恢复连接后将更新内容。'}
                </p>
            )}
            <div className="ll-layout">
                <TopicSidebar
                    topics={topics}
                    selected={topic?.id}
                    busy={busy}
                    ready={live.status === 'ready'}
                    onSelect={navigate}
                />
                <UploadDialog key={topic?.id} topic={topic} folder={folder} busy={busy} disabled={index} run={run}>
                    {renderTopic}
                </UploadDialog>
            </div>
            {request && (
                <ManagementDialogs
                    key={request.kind}
                    request={request}
                    busy={busy}
                    run={run}
                    onClose={() => setRequest(null)}
                    onCreated={(id) => go(id)}
                    onDeleted={() => go('')}
                />
            )}
        </div>
    )
}
