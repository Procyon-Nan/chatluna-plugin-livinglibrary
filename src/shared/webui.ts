import type {} from '@chatluna/ui-client/client'
import type { RuntimeActions, RuntimeStates } from '@chatluna/runtime-ui'
import type { Topic, DocumentContent, SearchHit, UploadFile } from './contracts.js'

declare module '@chatluna/ui-client/client' {
    interface States extends Pick<RuntimeStates, 'plugins.runtime' | 'plugins.document'> {
        'livinglibrary.topics': Topic[]
        'livinglibrary.settingsEntry': string | null
    }
    interface Actions extends Pick<RuntimeActions, 'plugins.save'> {
        'livinglibrary.search'(input: { query: string }): SearchHit[]
        'livinglibrary.createTopic'(input: { name: string }): { id: string }
        'livinglibrary.renameTopic'(input: { topic: string; name: string }): void
        'livinglibrary.deleteTopic'(input: { topic: string }): void
        'livinglibrary.mkdir'(input: { topic: string; path: string; folder?: string }): void
        'livinglibrary.upload'(input: { topic: string; folder: string; files: UploadFile[]; overwrite: boolean }): void
        'livinglibrary.move'(input: { topic: string; from: string; to: string }): void
        'livinglibrary.remove'(input: { topic: string; path: string }): void
        'livinglibrary.document'(input: { topic: string; path: string }): DocumentContent
        'livinglibrary.save'(input: { topic: string; path: string; content: string; revision: string }): void
        'livinglibrary.reindex'(input: { topic: string }): void
    }
}
