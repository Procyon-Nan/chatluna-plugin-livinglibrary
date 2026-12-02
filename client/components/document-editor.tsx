import * as React from 'react'
import MarkdownIt from 'markdown-it-ts'
import { Eye, Pencil, RefreshCw, Save } from 'lucide-react'
import { Alert, AlertDescription, Badge, Button, Skeleton, Textarea } from '@chatluna/ui-kit'
import { toast } from '@chatluna/ui-client/client'
import { Markdown } from '@chatluna/ui-code'
import type { Heading } from '../../src/shared/contracts.js'
import type { DocumentEditorState } from '../hooks/use-document-editor.js'

interface Props {
    anchor: string
    path: string
    state: DocumentEditorState
    busy: boolean
    onSave(): Promise<void>
    onReload(): void
}

export function DocumentEditor(props: Props) {
    const { state, busy, onReload } = props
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
    return <LoadedEditor {...props} document={state.document} />
}

function LoadedEditor({
    path,
    anchor,
    state,
    document,
    busy,
    onSave,
    onReload,
}: Props & { document: NonNullable<DocumentEditorState['document']> }) {
    const editorInput = React.useRef<HTMLTextAreaElement>(null)
    const preview = React.useRef<HTMLElement>(null)
    const initialAnchor = React.useRef(anchor)
    const [view, setView] = React.useState<'preview' | 'saved' | 'edit'>(() => {
        if (!state.dirty) return 'preview'
        return anchor ? 'saved' : 'edit'
    })
    const showEditor = view === 'edit'
    const indexedPreview = view === 'saved' && state.dirty
    const previewText = indexedPreview ? document.content : state.draft

    React.useLayoutEffect(() => {
        const requested = initialAnchor.current
        if (!requested || !preview.current) return
        initialAnchor.current = ''
        const heading = document.headings.find((item) => item.anchor === requested)
        // 按宿主渲染器的源行定位，文件头、引用或同名标题都可能改变 DOM 中的标题序号。
        const rendered = MarkdownIt({ html: false, linkify: true }).parse(document.content)
            .filter((token) => token.type === 'heading_open' && token.level === 0)
        const position = rendered.findIndex((token) => heading && token.map?.[0] === heading.line - 1)
        const target = preview.current.querySelectorAll<HTMLElement>(':scope > div > :is(h1,h2,h3,h4,h5,h6)')[position]
        if (!target) {
            toast.error('无法定位该章节，请重新查看知识集索引。')
            return
        }
        target.tabIndex = -1
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'start', behavior: 'instant' })
    }, [document])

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
                    {state.dirty && <Badge variant="secondary">{indexedPreview ? '已保存版本' : '未保存'}</Badge>}
                </div>
                <div className="ll-actions">
                    <Button
                        variant={showEditor ? 'ghost' : 'outline'}
                        disabled={busy}
                        onClick={() => setView(showEditor ? 'preview' : 'edit')}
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
                    {(showEditor || (state.dirty && !indexedPreview)) && (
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
                <article ref={preview} aria-label="正文预览" className="ll-reading">
                    {previewText.trim() ? <Markdown text={previewText} /> : <p className="ll-muted">文档内容为空。</p>}
                </article>
            )}
        </div>
    )
}
