import * as React from 'react'
import { ChevronRight, Ellipsis, FileText, Folder, FolderOpen, FolderPlus, Pencil, Trash2, Upload } from 'lucide-react'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@chatluna/ui-kit'
import type { LibraryEntry, Topic } from '../../src/shared/contracts.js'
import type { ManagementRequest } from './management-dialogs.js'

export function findEntry(entries: LibraryEntry[], path: string): LibraryEntry | undefined {
    let entry: LibraryEntry | undefined
    for (const name of path.split('/')) {
        entry = entries.find((item) => item.name === name)
        if (!entry) return
        entries = entry.children ?? []
    }
    return entry
}

interface Props {
    topic: Topic
    selection: { path: string }
    isDirectory: boolean
    busy: boolean
    onOpen(path: string): void
    manage(request: ManagementRequest): void
    choose(folder: string, directory?: boolean): void
}

export function FileTree({ topic, selection, isDirectory, busy, onOpen, manage, choose }: Props) {
    const { path } = selection
    const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set())
    React.useLayoutEffect(() => {
        if (!isDirectory && !path.includes('/')) return
        setExpanded((current) => {
            const next = new Set(current)
            for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) next.add(path.slice(0, i))
            if (isDirectory) next.add(path)
            return next
        })
    }, [selection, path, isDirectory])

    function toggle(folder: string) {
        setExpanded((current) => {
            const next = new Set(current)
            if (next.has(folder)) next.delete(folder)
            else next.add(folder)
            return next
        })
    }

    function branch(entries: LibraryEntry[], depth: number) {
        return (
            <ul className="ll-tree">
                {entries.map((item) => {
                    const folder = item.kind === 'directory'
                    const open = folder && expanded.has(item.path)
                    const Icon = folder ? (open ? FolderOpen : Folder) : FileText
                    return (
                        <li key={item.path}>
                            <div className="ll-tree-row" data-selected={path === item.path} style={{ paddingInlineStart: `calc(.25rem + ${depth} * .875rem)` }}>
                                {folder && (
                                    <button
                                        type="button"
                                        className="ll-tree-expander"
                                        aria-label={`${open ? '收起' : '展开'} ${item.name}`}
                                        aria-expanded={open}
                                        disabled={busy}
                                        onClick={() => toggle(item.path)}
                                    >
                                        <ChevronRight size={13} />
                                    </button>
                                )}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="ll-tree-name"
                                    data-kind={item.kind}
                                    aria-current={path === item.path ? 'page' : undefined}
                                    title={item.path}
                                    disabled={busy}
                                    onClick={() => onOpen(item.path)}
                                >
                                    <Icon />
                                    <span className="ll-truncate">{item.name}</span>
                                </Button>
                                <DropdownMenu>
                                    <DropdownMenuTrigger
                                        render={
                                            <Button
                                                variant="ghost"
                                                size="icon-xs"
                                                disabled={busy}
                                                aria-label={`${item.name} 的操作`}
                                            />
                                        }
                                    >
                                        <Ellipsis />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start">
                                        {folder && (
                                            <>
                                                <DropdownMenuItem onClick={() => choose(item.path)}>
                                                    <Upload />
                                                    上传文档
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => choose(item.path, true)}>
                                                    <Folder />
                                                    上传目录
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        manage({ kind: 'create-folder', topic, folder: item.path })
                                                    }
                                                >
                                                    <FolderPlus />
                                                    新建子目录
                                                </DropdownMenuItem>
                                            </>
                                        )}
                                        <DropdownMenuItem onClick={() => manage({ kind: 'move', topic, entry: item })}>
                                            <Pencil />
                                            移动或重命名
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            variant="destructive"
                                            onClick={() => manage({ kind: 'delete-entry', topic, entry: item })}
                                        >
                                            <Trash2 />
                                            删除
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                            {open && branch(item.children ?? [], depth + 1)}
                        </li>
                    )
                })}
            </ul>
        )
    }

    return branch(topic.entries, 0)
}
