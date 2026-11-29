import * as React from 'react'
import { Save, RefreshCw } from 'lucide-react'
import { Button, Textarea } from '@chatluna/ui-kit'
import type { Heading } from '../../src/shared/contracts.js'
import type { DocumentEditorState } from '../hooks/use-document-editor.js'

interface Props {
    state: DocumentEditorState
    busy: boolean
    onSave(): Promise<void>
    onReload(): void
}

export function DocumentEditor({ state, busy, onSave, onReload }: Props) {
    const editorInput = React.useRef<HTMLTextAreaElement>(null)
    function jump(heading: Heading) {
        const area = editorInput.current
        if (!area) return
        area.focus()
        area.setSelectionRange(heading.start, heading.start)
        area.scrollTop = Math.max(0, (heading.line - 3) * 24)
    }

    if (state.error && !state.document)
        return (
            <p className="ll-error" role="alert">
                {state.error}
                <Button variant="outline" disabled={busy} onClick={onReload}>
                    重新加载
                </Button>
            </p>
        )
    if (!state.document) return <p role="status">正在读取文档…</p>
    return (
        <div className="ll-document">
            <div className="ll-document-bar">
                <span>Markdown 正文{state.dirty ? ' · 未保存' : ''}</span>
                <Button variant="outline" disabled={busy} onClick={onReload}>
                    <RefreshCw />
                    重新加载
                </Button>
                <Button disabled={busy || !state.dirty || state.conflict} onClick={() => void onSave()}>
                    <Save />
                    保存
                </Button>
            </div>
            {state.conflict && (
                <p className="ll-error" role="alert">
                    文档已在其他位置更新，当前草稿已保留。请复制需要保留的修改，再重新加载最新正文。
                </p>
            )}
            {state.error && (
                <p className="ll-error" role="alert">
                    {state.error}
                </p>
            )}
            {state.storageError && (
                <p className="ll-error" role="alert">
                    {state.storageError}
                </p>
            )}
            {state.dirty && !state.storageError && (
                <p className="ll-muted">草稿暂存在当前标签页，返回此文档可继续编辑。</p>
            )}
            <div className="ll-editor-layout">
                <div>
                    <Textarea
                        ref={editorInput}
                        value={state.draft}
                        onChange={(event) => state.setDraft(event.target.value)}
                        className="ll-editor"
                        spellCheck={false}
                        aria-label="Markdown 正文"
                        disabled={busy}
                    />
                </div>
                <aside className="ll-outline">
                    <h3>文档目录</h3>
                    {state.document.headings.map((heading) => (
                        <button
                            type="button"
                            key={heading.anchor}
                            disabled={state.dirty}
                            onClick={() => jump(heading)}
                            style={{ paddingLeft: heading.level === 2 ? 20 : 8 }}
                        >
                            {heading.title}
                        </button>
                    ))}
                    {state.document.headings.length === 0 && (
                        <p className="ll-muted">没有一级或二级标题，可直接读取全文。</p>
                    )}
                    {state.dirty && <p className="ll-muted">保存后更新目录。</p>}
                </aside>
            </div>
        </div>
    )
}
