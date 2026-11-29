import * as React from 'react'
import { Plus } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle, Button, EmptyState, PageHeader, Skeleton } from '@chatluna/ui-kit'
import { apiErrorMessage, toast, useLive } from '@chatluna/ui-client/client'
import type {} from '../src/shared/webui.js'
import { TopicWorkspace } from './components/topic-workspace.js'
import { findEntry } from './components/file-browser.js'
import { ManagementDialogs, type ManagementRequest } from './components/management-dialogs.js'
import { useDocumentEditor } from './hooks/use-document-editor.js'

export function LibraryPage() {
    const live = useLive('livinglibrary.topics')
    const topics = live.data ?? []
    const [location, setLocation] = React.useState({ topicId: '', path: '', index: false })
    const [busy, setBusy] = React.useState(false)
    const [request, setRequest] = React.useState<ManagementRequest | null>(null)
    const topic = topics.find((item) => item.id === location.topicId) ?? topics[0]
    const path = topic?.id === location.topicId ? location.path : ''
    const index = topic?.id === location.topicId && location.index
    const entry = topic && path ? findEntry(topic.entries, path) : undefined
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
        setLocation({ topicId: nextTopic, path: nextPath, index: showIndex })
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

    const ready = live.status === 'ready'
    let error = live.error
    if (live.status === 'missing') error = '知识主题数据源尚未注册。'
    if (live.status === 'offline') error = '连接已断开，恢复连接后将更新内容。'
    const createButton = (
        <Button variant={topic ? 'outline' : 'default'} onClick={createTopic} disabled={busy || !ready}>
            <Plus />
            新建主题
        </Button>
    )
    return (
        <div className="ll-page">
            <PageHeader title="知识库" actions={topic && createButton} />
            <div className="ll-layout">
                {error && (
                    <Alert variant="destructive">
                        <AlertTitle>无法同步知识库</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}
                {!topic && live.status === 'loading' && (
                    <div role="status" aria-label="正在加载知识主题">
                        <Skeleton className="h-24 w-full" />
                    </div>
                )}
                {!topic && ready && !error && (
                    <EmptyState
                        title="尚未创建知识主题"
                        hint="先创建一个主题，例如「Linux 系统」，再上传相关文档。目录与章节会自动编入索引。"
                        actions={createButton}
                    />
                )}
                {topic && (
                    <TopicWorkspace
                        key={topic.id}
                        topic={topic}
                        path={path}
                        entry={entry}
                        index={index}
                        topics={topics}
                        onSelectTopic={navigate}
                        editor={editor}
                        busy={busy || !ready}
                        navigate={(path, index) => navigate(topic.id, path, index)}
                        manage={setRequest}
                        run={run}
                    />
                )}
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
