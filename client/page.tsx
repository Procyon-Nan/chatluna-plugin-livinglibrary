import * as React from 'react'
import { FolderPlus, Plus } from 'lucide-react'
import {
    Alert,
    AlertDescription,
    AlertTitle,
    Button,
    PageHeader,
    Skeleton,
    Tabs,
    TabsList,
    TabsTrigger,
    TabsContent,
} from '@chatluna/ui-kit'
import { apiErrorMessage, toast, useLive } from '@chatluna/ui-client/client'
import type {} from '../src/shared/webui.js'
import { INDEX_FILE } from '../src/shared/limits.js'
import { LibrarySearch } from './components/library-search.js'
import { TopicList } from './components/topic-list.js'
import { TopicWorkspace } from './components/topic-workspace.js'
import { findEntry } from './components/file-tree.js'
import { ManagementDialogs, type ManagementRequest } from './components/management-dialogs.js'
import { useCollectionTransition } from './hooks/use-collection-transition.js'
import { useDocumentEditor } from './hooks/use-document-editor.js'
import { Settings } from './settings.js'
import { Guide } from './guide.js'

const tabs = { topics: '知识集', settings: '插件配置', guide: '插件使用指南' }

export function LibraryPage() {
    const topicsPanel = React.useRef<HTMLDivElement>(null)
    const settingsPanel = React.useRef<HTMLDivElement>(null)
    const [settingsToolbar, setSettingsToolbar] = React.useState<HTMLDivElement | null>(null)
    const [tab, setTab] = React.useState('topics')
    const [uploadToolbar, setUploadToolbar] = React.useState<HTMLDivElement | null>(null)
    React.useLayoutEffect(() => {
        if (tab === 'topics' && topicsPanel.current) topicsPanel.current.scrollTop = 0
        if (tab === 'settings' && settingsPanel.current) settingsPanel.current.scrollTop = 0
    }, [tab])
    const live = useLive('livinglibrary.topics')
    const topics = live.data ?? []
    const [location, setLocation] = React.useState({ topicId: '', path: '', anchor: '' })
    const [busy, setBusy] = React.useState(false)
    const [request, setRequest] = React.useState<ManagementRequest | null>(null)
    const topic = topics.find((item) => item.id === location.topicId)
    const prepareTransition = useCollectionTransition(topicsPanel, topic?.id)
    const { path } = location
    const entry = topic && path ? findEntry(topic.entries, path) : undefined
    const editor = useDocumentEditor(topic?.id, entry?.kind === 'file' ? path : undefined, entry?.revision)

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

    function go(topicId: string, path = '', anchor = '') {
        prepareTransition(topicId)
        setLocation({ topicId, path, anchor })
    }

    function navigate(topicId: string, nextPath = INDEX_FILE, anchor = '') {
        const proceed = () => go(topicId, nextPath, anchor)
        if (topic?.id === topicId && nextPath === path) return proceed()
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
    return (
        <Tabs className="ll-page" value={tab} onValueChange={setTab}>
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
                </div>
            </PageHeader>
            <TabsContent ref={topicsPanel} value="topics" keepMounted className="ll-layout">
                <div className="ll-browser-toolbar">
                    <LibrarySearch topics={topics} onOpen={navigate} />
                    {topic ? (
                        <>
                            <div ref={setUploadToolbar} />
                            <Button variant="outline" disabled={busy || !ready} onClick={() => setRequest({ kind: 'create-folder', topic, folder: '' })}>
                                <FolderPlus /> 新建目录
                            </Button>
                        </>
                    ) : (
                        <Button disabled={busy || !ready} onClick={() => setRequest({ kind: 'create-topic' })}>
                            <Plus /> 新建知识集
                        </Button>
                    )}
                </div>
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
                {!topic && (topics.length > 0 || (ready && !error)) && (
                    <TopicList topics={topics} onOpen={navigate} />
                )}
                {topic && (
                    <TopicWorkspace
                        key={topic.id}
                        uploadToolbar={uploadToolbar}
                        topic={topic}
                        selection={location}
                        entry={entry}
                        editor={editor}
                        busy={busy || !ready}
                        navigate={(path, anchor) => navigate(topic.id, path, anchor)}
                        onHome={() => navigate('', '')}
                        manage={setRequest}
                        run={run}
                    />
                )}
            </TabsContent>
            <TabsContent ref={settingsPanel} value="settings" keepMounted className="ll-layout">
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
