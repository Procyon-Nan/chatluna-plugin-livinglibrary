import * as React from 'react'
import { apiErrorMessage, callAction, toast, useDirtyGuard } from '@chatluna/ui-client/client'
import type {} from '../../src/shared/webui.js'
import type { DocumentContent } from '../../src/shared/contracts.js'
import { readDraft, writeDraft, clearDraft } from '../editor-drafts.js'

interface LoadedDocument {
    key: string
    document: DocumentContent
    draft: string
    baseRevision: string
}

function restoreDocument(topic: string, path: string, key: string, document: DocumentContent): LoadedDocument {
    // 在响应到达时取草稿，保留请求期间继续输入的内容。
    const saved = readDraft(topic, path)
    if (saved && saved.content !== document.content)
        return { key, document, draft: saved.content, baseRevision: saved.revision }
    if (saved) clearDraft(topic, path)
    return { key, document, draft: document.content, baseRevision: document.revision }
}

export function useDocumentEditor(topic: string | undefined, path: string | undefined, revision: string | undefined) {
    const key = JSON.stringify([topic, path])
    const [loaded, setLoaded] = React.useState<LoadedDocument | null>(null)
    const [error, setError] = React.useState('')
    const [storageError, setStorageError] = React.useState('')
    const request = React.useRef(0)
    const current = loaded?.key === key ? loaded : null
    const dirty = current !== null && current.document.content !== current.draft
    const conflict =
        current !== null &&
        (current.baseRevision !== current.document.revision ||
            (revision !== undefined && revision !== current.document.revision))
    useDirtyGuard(dirty)

    React.useEffect(() => {
        const ticket = ++request.current
        setError('')
        setStorageError('')
        if (!topic || !path) return
        void callAction('livinglibrary.document', { topic, path })
            .then((document) => {
                if (ticket !== request.current) return
                setLoaded(restoreDocument(topic, path, key, document))
            })
            .catch((error) => {
                if (ticket === request.current) setError(apiErrorMessage(error))
            })
        return () => {
            request.current++
        }
    }, [topic, path, revision, key])

    function setDraft(content: string) {
        if (!topic || !path || !current) return
        const baseRevision = content === current.document.content ? current.document.revision : current.baseRevision
        setLoaded({ ...current, draft: content, baseRevision })
        try {
            if (content === current.document.content) clearDraft(topic, path)
            else writeDraft(topic, path, { revision: baseRevision, content })
            setStorageError('')
        } catch (error) {
            setStorageError(`草稿暂存失败：${apiErrorMessage(error)}。请保存正文后再刷新页面。`)
        }
    }

    async function save() {
        if (!topic || !path || !current) return
        const ticket = ++request.current
        await callAction('livinglibrary.save', { topic, path, content: current.draft, revision: current.baseRevision })
        toast.success('文档已保存，索引已更新。')
        if (ticket !== request.current) return
        const document = await callAction('livinglibrary.document', { topic, path })
        if (ticket !== request.current) return
        const saved = readDraft(topic, path)
        // 离开路由后重新打开并继续编辑时，旧保存请求不能清除新草稿。
        if (saved && (saved.content !== current.draft || saved.revision !== current.baseRevision)) return
        clearDraft(topic, path)
        setError('')
        setLoaded({ key, document, draft: document.content, baseRevision: document.revision })
        setStorageError('')
    }

    function discard() {
        if (!topic || !path || !current) return
        const saved = readDraft(topic, path)
        if (saved && (saved.content !== current.draft || saved.revision !== current.baseRevision)) return
        clearDraft(topic, path)
        setLoaded({ ...current, draft: current.document.content, baseRevision: current.document.revision })
        setStorageError('')
    }

    async function reload() {
        if (!topic || !path) return
        const ticket = ++request.current
        const requestedDraft = readDraft(topic, path)
        const document = await callAction('livinglibrary.document', { topic, path })
        if (ticket !== request.current || readDraft(topic, path) !== requestedDraft) return
        // 首次加载失败时没有可供确认放弃的正文，重试仍应恢复该文件的草稿。
        if (current) clearDraft(topic, path)
        setLoaded(restoreDocument(topic, path, key, document))
        setError('')
        setStorageError('')
    }

    return {
        document: current?.document ?? null,
        draft: current?.draft ?? '',
        setDraft,
        error,
        storageError,
        dirty,
        conflict,
        save,
        discard,
        reload,
    }
}

export type DocumentEditorState = ReturnType<typeof useDocumentEditor>
