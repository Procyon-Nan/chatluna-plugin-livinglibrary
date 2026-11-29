import { Ellipsis, Files, ListTree, Pencil, RefreshCw, Trash2 } from 'lucide-react'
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
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@chatluna/ui-kit'
import { callAction, toast } from '@chatluna/ui-client/client'
import type { LibraryEntry, Topic } from '../../src/shared/contracts.js'
import type { DocumentEditorState } from '../hooks/use-document-editor.js'
import { DocumentEditor } from './document-editor.js'
import { FileBrowser } from './file-browser.js'
import type { ManagementRequest } from './management-dialogs.js'
import { TopicPicker } from './topic-picker.js'
import { TopicIndex } from './topic-index.js'

interface Props {
    topic: Topic
    path: string
    entry: LibraryEntry | undefined
    index: boolean
    topics: Topic[]
    onSelectTopic(id: string): void
    editor: DocumentEditorState
    busy: boolean
    navigate(path: string, index?: boolean): void
    manage(request: ManagementRequest): void
    run(action: () => Promise<void>): Promise<void>
}

export function TopicWorkspace({
    topic,
    path,
    entry,
    index,
    topics,
    onSelectTopic,
    busy,
    editor,
    navigate,
    manage,
    run,
}: Props) {
    async function reindex() {
        await callAction('livinglibrary.reindex', { topic: topic.id })
        toast.success('索引已更新。')
    }
    return (
        <section className="ll-workspace" aria-label={topic.name ?? topic.id}>
            {topic.error && (
                <Alert variant="destructive">
                    <AlertTitle>索引更新失败</AlertTitle>
                    <AlertDescription>{topic.error}</AlertDescription>
                </Alert>
            )}
            <Tabs
                className="gap-5"
                value={index ? 'index' : 'files'}
                onValueChange={(value) => navigate('', value === 'index')}
            >
                <div className="ll-view-toolbar">
                    <TabsList aria-label="主题视图">
                        <TabsTrigger value="files" disabled={busy}>
                            <Files />
                            文档
                        </TabsTrigger>
                        <TabsTrigger value="index" disabled={busy}>
                            <ListTree />
                            主题索引
                        </TabsTrigger>
                    </TabsList>
                    <div className="ll-topic-controls">
                        <TopicPicker topics={topics} selected={topic} onSelect={onSelectTopic} busy={busy} />
                        <span className="ll-muted">{topic.documents} 份文档</span>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={<Button variant="ghost" size="icon" disabled={busy} aria-label="主题操作" />}
                            >
                                <Ellipsis />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => manage({ kind: 'rename-topic', topic })}>
                                    <Pencil />
                                    重命名主题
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
                                    删除主题
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
                <TabsContent value="files">
                    <FileBrowser
                        topic={topic}
                        path={path}
                        entry={entry}
                        busy={busy}
                        onNavigate={navigate}
                        manage={manage}
                        run={run}
                    >
                        <DocumentEditor
                            key={path}
                            state={editor}
                            busy={busy}
                            onSave={() => run(editor.save)}
                            onReload={() => {
                                if (editor.dirty) manage({ kind: 'reload', proceed: editor.reload })
                                else void run(editor.reload)
                            }}
                        />
                    </FileBrowser>
                </TabsContent>
                <TabsContent value="index">
                    <TopicIndex topic={topic} onOpen={(file) => navigate(file)} />
                </TabsContent>
            </Tabs>
        </section>
    )
}
