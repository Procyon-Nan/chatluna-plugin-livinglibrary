import * as React from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import {
    Alert,
    AlertDescription,
    AlertTitle,
    Button,
    EmptyState,
    PageHeader,
    Skeleton,
    Tabs,
    TabsList,
    TabsTrigger,
    TabsContent,
} from '@chatluna/ui-kit'
import { apiErrorMessage, toast, useLive } from '@chatluna/ui-client/client'
import type {} from '../src/shared/webui.js'
import { TopicList } from './components/topic-list.js'
import { TopicWorkspace } from './components/topic-workspace.js'
import { findEntry } from './components/file-tree.js'
import { ManagementDialogs, type ManagementRequest } from './components/management-dialogs.js'
import { useDocumentEditor } from './hooks/use-document-editor.js'
import { Settings } from './settings.js'
import { Guide } from './guide.js'

const tabs = { topics: '知识集', settings: '插件配置', guide: '插件使用指南' }

export function LibraryPage() {
    const pageRef = React.useRef<HTMLDivElement>(null)
    const [settingsToolbar, setSettingsToolbar] = React.useState<HTMLDivElement | null>(null)
    const [tab, setTab] = React.useState('topics')
    React.useLayoutEffect(() => {
        pageRef.current?.scrollTo({ top: 0, behavior: 'instant' })
    }, [tab])
    const live = useLive('livinglibrary.topics')
    const topics = live.data ?? []
    const [location, setLocation] = React.useState({ topicId: '', path: '', index: false })
    const [busy, setBusy] = React.useState(false)
    const [request, setRequest] = React.useState<ManagementRequest | null>(null)
    const topic = topics.find((item) => item.id === location.topicId)
    const { path, index } = location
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

    function navigate(nextTopic: string, nextPath = '', showIndex = false) {
        const proceed = () => go(nextTopic, nextPath, showIndex)
        if (!editor.dirty) return proceed()
        setRequest({
            kind: 'discard',
            proceed: () => {
                editor.discard()
                proceed()
            },
        })
    }

    function includesDocument(entryPath: string) {
        return path === entryPath || path.startsWith(entryPath + '/')
    }

    const changesOpenEntry =
        (request?.kind === 'move' || request?.kind === 'delete-entry') && includesDocument(request.entry.path)
    const discardsDraft = editor.dirty && (request?.kind === 'delete-topic' || changesOpenEntry)

    const ready = live.status === 'ready'
    let error = live.error
    if (live.status === 'missing') error = '知识集数据源尚未注册。'
    if (live.status === 'offline') error = '连接已断开，恢复连接后将更新内容。'
    const createButton = (
        <Button onClick={() => setRequest({ kind: 'create-topic' })} disabled={busy || !ready}>
            <Plus />
            新建知识集
        </Button>
    )
    return (
        <Tabs ref={pageRef} className="ll-page" value={tab} onValueChange={setTab}>
            <PageHeader title="LivingLibrary">
                <div className="flex items-center justify-between gap-2">
                    <TabsList activateOnFocus aria-label="livinglibrary" className="min-w-0 justify-start overflow-x-auto">
                        {Object.entries(tabs).map(([value, label]) => (
                            <TabsTrigger key={value} value={value}>
                                {label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    {tab === 'settings' && <div ref={setSettingsToolbar} className="flex shrink-0 gap-2" />}
                    {tab === 'topics' && topic && (
                        <Button variant="outline" onClick={() => navigate('')} disabled={busy}>
                            <ArrowLeft />
                            全部知识集
                        </Button>
                    )}
                    {tab === 'topics' && !topic && topics.length > 0 && createButton}
                </div>
            </PageHeader>
            <TabsContent value="topics" keepMounted className="ll-layout">
                {error && (
                    <Alert variant="destructive">
                        <AlertTitle>无法同步知识库</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}
                {!topic && live.status === 'loading' && (
                    <div role="status" aria-label="正在加载知识集">
                        <Skeleton className="h-24 w-full" />
                    </div>
                )}
                {!topics.length && ready && !error && (
                    <EmptyState
                        title="尚未创建知识集"
                        hint="先创建一个知识集，例如「Linux 系统」，再上传相关文档。目录与章节会自动编入索引。"
                        actions={createButton}
                    />
                )}
                {!topic && topics.length > 0 && <TopicList topics={topics} onOpen={navigate} />}
                {topic && (
                    <TopicWorkspace
                        key={topic.id}
                        topic={topic}
                        path={path}
                        entry={entry}
                        index={index}
                        editor={editor}
                        busy={busy || !ready}
                        navigate={(path, index) => navigate(topic.id, path, index)}
                        manage={setRequest}
                        run={run}
                    />
                )}
            </TabsContent>
            <TabsContent value="settings" keepMounted className="ll-layout">
                <Settings toolbar={settingsToolbar} topics={live} />
            </TabsContent>
            <TabsContent value="guide" className="ll-layout">
                <Guide />
            </TabsContent>
            {request && (
                <ManagementDialogs
                    key={request.kind}
                    request={request}
                    busy={busy}
                    run={run}
                    onClose={() => setRequest(null)}
                    onCreated={(id) => go(id)}
                    discardsDraft={discardsDraft}
                    onDeleted={() => {
                        if (discardsDraft) editor.discard()
                        go('')
                    }}
                    onEntryChanged={(from, to) => {
                        if (!topic || !changesOpenEntry) return
                        if (discardsDraft) editor.discard()
                        go(topic.id, to ? to + path.slice(from.length) : '')
                    }}
                />
            )}
        </Tabs>
    )
}
