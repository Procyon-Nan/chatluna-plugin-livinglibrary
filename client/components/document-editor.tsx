import * as React from 'react'
import { Eye, Pencil, RefreshCw, Save } from 'lucide-react'
import { Alert, AlertDescription, Badge, Button, Skeleton, Textarea } from '@chatluna/ui-kit'
import { Markdown } from '@chatluna/ui-code'
import type { Heading } from '../../src/shared/contracts.js'
import type { DocumentEditorState } from '../hooks/use-document-editor.js'

interface Props {
    path: string
    state: DocumentEditorState
    busy: boolean
    onSave(): Promise<void>
    onReload(): void
}

export function DocumentEditor({ path, state, busy, onSave, onReload }: Props) {
    if (!state.document) {
        if (state.error)
            return (
                <Alert variant="destructive">
                    <AlertDescription>{state.error}</AlertDescription>
                    <Button variant="outline" disabled={busy} onClick={onReload}>
                        重新加载
                    </Button>
                </Alert>
            )
        return (
            <div role="status" aria-label="正在读取文档">
                <Skeleton className="h-24 w-full" />
            </div>
        )
    }
    return <LoadedEditor path={path} state={state} document={state.document} busy={busy} onSave={onSave} onReload={onReload} />
}

function LoadedEditor({
    path,
    state,
    document,
    busy,
    onSave,
    onReload,
}: Props & { document: NonNullable<DocumentEditorState['document']> }) {
    const editorInput = React.useRef<HTMLTextAreaElement>(null)
    const [showEditor, setEditing] = React.useState(state.dirty)

    function jump(heading: Heading) {
        const area = editorInput.current
        if (!area) return
        area.focus()
        area.setSelectionRange(heading.start, heading.start)
        area.scrollTop = Math.max(0, (heading.line - 3) * 24)
    }

    return (
        <div className="ll-document">
            <div className="ll-document-bar">
                <div className="ll-section-label">
                    <span className="ll-truncate" title={path}>{path}</span>
                    {state.dirty && <Badge variant="secondary">未保存</Badge>}
                </div>
                <div className="ll-actions">
                    <Button
                        variant={showEditor ? 'ghost' : 'outline'}
                        disabled={busy}
                        onClick={() => setEditing(!showEditor)}
                    >
                        {showEditor ? <Eye /> : <Pencil />}
                        {showEditor ? '预览' : '编辑正文'}
                    </Button>
                    {showEditor && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="重新加载"
                            title="重新加载"
                            disabled={busy}
                            onClick={onReload}
                        >
                            <RefreshCw />
                        </Button>
                    )}
                    {(showEditor || state.dirty) && (
                        <Button disabled={busy || !state.dirty || state.conflict} onClick={() => void onSave()}>
                            <Save />
                            保存
                        </Button>
                    )}
                </div>
            </div>
            {state.conflict && (
                <Alert variant="destructive">
                    <AlertDescription>
                        文档已在其他位置更新，当前草稿已保留。请复制需要保留的修改，再重新加载最新正文。
                    </AlertDescription>
                </Alert>
            )}
            {state.error && (
                <Alert variant="destructive">
                    <AlertDescription>{state.error}</AlertDescription>
                </Alert>
            )}
            {state.storageError && (
                <Alert variant="destructive">
                    <AlertDescription>{state.storageError}</AlertDescription>
                </Alert>
            )}
            {state.dirty && !state.storageError && <p className="ll-muted">草稿暂存在当前标签页。</p>}
            {showEditor ? (
                <div className="ll-editor-layout">
                    <Textarea
                        ref={editorInput}
                        value={state.draft}
                        onChange={(event) => state.setDraft(event.target.value)}
                        className="ll-editor"
                        spellCheck={false}
                        aria-label="Markdown 正文"
                        disabled={busy}
                    />
                    {document.headings.length > 0 && (
                        <aside className="ll-outline" aria-label="文档目录">
                            <h3 className="ll-section-label">文档目录</h3>
                            {document.headings.map((heading) => (
                                <Button
                                    key={heading.anchor}
                                    variant="ghost"
                                    size="sm"
                                    data-level={heading.level}
                                    disabled={state.dirty}
                                    onClick={() => jump(heading)}
                                    title={heading.title}
                                >
                                    {heading.title}
                                </Button>
                            ))}
                            {state.dirty && <p className="ll-muted">保存后更新目录。</p>}
                        </aside>
                    )}
                </div>
            ) : (
                <article aria-label="正文预览" className="ll-reading">
                    {state.draft.trim() ? <Markdown text={state.draft} /> : <p className="ll-muted">文档内容为空。</p>}
                </article>
            )}
        </div>
    )
}
