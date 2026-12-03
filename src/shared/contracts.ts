export interface Heading {
    title: string
    level: 1 | 2
    anchor: string
    start: number
    titleEnd: number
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
    error: string | null
}

export interface SearchHit {
    topic: string
    path: string
    kind: 'topic' | LibraryEntry['kind']
    excerpt?: string
}

export interface ReadResult {
    topic: string
    reference?: string
    content: string
    offset: number
    nextOffset: number | null
    totalCharacters: number
}

export interface ReadInput {
    topic: string
    reference?: string | undefined
    offset?: number | undefined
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
