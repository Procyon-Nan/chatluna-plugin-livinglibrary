export interface Heading {
    title: string
    level: 1 | 2
    anchor: string
    start: number
    end: number
    line: number
}

export interface LibraryEntry {
    name: string
    path: string
    kind: 'directory' | 'file'
    children?: LibraryEntry[]
    headings?: Heading[]
    revision?: string
}

export interface Topic {
    id: string
    name: string | null
    entries: LibraryEntry[]
    documents: number
    index: string
    error: string | null
}

export interface ReadResult {
    topic: string
    reference: string
    revision: string
    content: string
    offset: number
    nextOffset: number | null
    totalCharacters: number
}

export interface ReadInput {
    topic: string
    reference: string
    offset?: number | undefined
    revision?: string | undefined
}

export interface UploadFile {
    path: string
    content: string
}

export interface DocumentContent {
    content: string
    revision: string
    headings: Heading[]
}
