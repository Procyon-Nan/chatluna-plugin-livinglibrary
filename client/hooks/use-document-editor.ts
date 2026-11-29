import * as React from 'react'
import { apiErrorMessage, callAction, toast } from '@chatluna/ui-client/client'
import type {} from '../../src/shared/webui.js'
import type { DocumentContent } from '../../src/shared/contracts.js'

export function useDocumentEditor(topic: string | undefined, path: string | undefined) {
    const [document, setDocument] = React.useState<DocumentContent | null>(null)
    const [draft, setDraft] = React.useState('')
    const [error, setError] = React.useState('')
    const dirty = document !== null && document.content !== draft

    React.useEffect(() => {
        setDocument(null)
        setError('')
        if (!topic || !path) return
        let active = true
        void callAction('livinglibrary.document', { topic, path })
            .then((result) => {
                if (!active) return
                setDocument(result)
                setDraft(result.content)
            })
            .catch((error) => {
                if (active) setError(apiErrorMessage(error))
            })
        return () => {
            active = false
        }
    }, [topic, path])

    React.useEffect(() => {
        if (!dirty) return
        const onUnload = (event: BeforeUnloadEvent) => event.preventDefault()
        window.addEventListener('beforeunload', onUnload)
        return () => window.removeEventListener('beforeunload', onUnload)
    }, [dirty])

    async function save() {
        if (!topic || !path || !document) return
        await callAction('livinglibrary.save', { topic, path, content: draft, revision: document.revision })
        const updated = await callAction('livinglibrary.document', { topic, path })
        setDocument(updated)
        setDraft(updated.content)
        toast.success('文档已保存，索引已更新。')
    }

    function discard() {
        if (document) setDraft(document.content)
    }

    return { document, draft, setDraft, error, dirty, save, discard }
}

export type DocumentEditorState = ReturnType<typeof useDocumentEditor>
