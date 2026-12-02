import * as React from 'react'
import { BookOpen, ChevronRight, FileText, Folder } from 'lucide-react'
import { Alert, AlertDescription, Button, EmptyState, SearchBox } from '@chatluna/ui-kit'
import { apiErrorMessage, callAction } from '@chatluna/ui-client/client'
import type { SearchHit, Topic } from '../../src/shared/contracts.js'

interface Props {
    topics: Topic[]
    onOpen(id: string, path?: string): void
}

export function LibrarySearch({ topics, onOpen }: Props) {
    const [query, setQuery] = React.useState('')
    const [open, setOpen] = React.useState(false)
    const term = query.trim()
    return (
        <div
            className="ll-search"
            onFocus={() => setOpen(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
            }}
            onKeyDownCapture={(event) => {
                if (event.key !== 'Escape' || event.nativeEvent.isComposing || !open || !term) return
                event.stopPropagation()
                event.currentTarget.querySelector('input')?.focus()
                setOpen(false)
            }}
        >
            <div onClick={() => setOpen(true)}>
                <SearchBox value={query} onChange={(value) => {
                    setQuery(value)
                    setOpen(true)
                }} placeholder="查询" clearLabel="清除查询" className="w-full sm:w-full" />
            </div>
            {open && term && (
                <div className="ll-search-results">
                    <SearchResults key={term} topics={topics} query={term} onOpen={(id, path) => {
                        setOpen(false)
                        onOpen(id, path)
                    }} />
                </div>
            )}
        </div>
    )
}

function SearchResults({ topics, query, onOpen }: Props & { query: string }) {
    const [result, setResult] = React.useState<SearchHit[] | string>()
    React.useEffect(() => {
        let active = true
        const timer = setTimeout(async () => {
            try {
                const hits = await callAction('livinglibrary.search', { query })
                if (active) setResult(hits)
            } catch (cause) {
                if (active) setResult(apiErrorMessage(cause))
            }
        }, 160)
        return () => {
            active = false
            clearTimeout(timer)
        }
    }, [query, topics])

    if (typeof result === 'string') return <Alert variant="destructive"><AlertDescription>{result}</AlertDescription></Alert>
    if (!result) return <p role="status" className="ll-muted">正在查询…</p>
    if (!result.length) return <EmptyState title="没有匹配结果" />
    const names = new Map(topics.map((topic) => [topic.id, topic.name ?? topic.id]))
    const icons = { topic: BookOpen, directory: Folder, file: FileText }
    return (
        <ul aria-label="查询结果">
            {result.map(({ topic, path, kind, excerpt }) => {
                const Icon = icons[kind]
                return (
                    <li key={topic + '/' + path}>
                        <Button variant="ghost" className="ll-topic-row" onClick={() => onOpen(topic, path || undefined)}>
                            <Icon />
                            <span className="grid min-w-0 flex-1 text-left">
                                <span className="ll-truncate">{names.get(topic)}{path && ' / ' + path}</span>
                                {excerpt && <span className="ll-truncate text-xs text-muted-foreground">{excerpt}</span>}
                            </span>
                            <ChevronRight />
                        </Button>
                    </li>
                )
            })}
        </ul>
    )
}
