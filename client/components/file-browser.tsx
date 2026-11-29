import * as React from 'react'
import { Ellipsis, FileText, Folder, FolderPlus, Pencil, Trash2 } from 'lucide-react'
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    EmptyState,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@chatluna/ui-kit'
import type { LibraryEntry, Topic } from '../../src/shared/contracts.js'

import type { ManagementRequest } from './management-dialogs.js'
import { UploadDialog } from './upload-dialog.js'

export function findEntry(entries: LibraryEntry[], path: string): LibraryEntry | undefined {
    for (const entry of entries) {
        if (entry.path === path) return entry
        const child = entry.children && findEntry(entry.children, path)
        if (child) return child
    }
}

interface Props {
    topic: Topic
    path: string
    entry: LibraryEntry | undefined
    busy: boolean
    onNavigate(path: string): void
    manage(request: ManagementRequest): void
    run(action: () => Promise<void>): Promise<void>
    children: React.ReactNode
}

export function FileBrowser({ topic, path, entry, busy, onNavigate, manage, run, children }: Props) {
    const parts = path ? ['全部文件', ...path.split('/')] : ['全部文件']
    const entries = entry?.children ?? topic.entries
    function listing() {
        if (!entries.length)
            return <EmptyState title="目录中还没有文档" hint="拖入 Markdown 文件，或使用上传按钮导入文件和目录。" />
        return (
            <Table className="ll-file-table">
                <TableHeader>
                    <TableRow>
                        <TableHead>名称</TableHead>
                        <TableHead>内容</TableHead>
                        <TableHead>
                            <span className="sr-only">操作</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {entries.map((item) => (
                        <TableRow key={item.path}>
                            <TableCell>
                                <Button
                                    className="ll-file-open"
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() => onNavigate(item.path)}
                                >
                                    {item.kind === 'directory' ? <Folder /> : <FileText />}
                                    <span title={item.name}>{item.name}</span>
                                </Button>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                                {item.kind === 'directory'
                                    ? `${item.children?.length ?? 0} 项`
                                    : `${item.headings?.length ?? 0} 个标题`}
                            </TableCell>
                            <TableCell>
                                <DropdownMenu>
                                    <DropdownMenuTrigger
                                        render={
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                disabled={busy}
                                                aria-label={`${item.name} 的操作`}
                                            />
                                        }
                                    >
                                        <Ellipsis />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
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
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        )
    }
    const breadcrumb = (
        <Breadcrumb aria-label="当前位置">
            <BreadcrumbList>
                {parts.map((part, i) => (
                    <React.Fragment key={i}>
                        {i > 0 && <BreadcrumbSeparator />}
                        <BreadcrumbItem>
                            {i === parts.length - 1 ? (
                                <BreadcrumbPage>{part}</BreadcrumbPage>
                            ) : (
                                <BreadcrumbLink
                                    render={<button type="button" disabled={busy} />}
                                    onClick={() => onNavigate(parts.slice(1, i + 1).join('/'))}
                                >
                                    {part}
                                </BreadcrumbLink>
                            )}
                        </BreadcrumbItem>
                    </React.Fragment>
                ))}
            </BreadcrumbList>
        </Breadcrumb>
    )
    if (path && !entry)
        return (
            <EmptyState
                title="这个位置已移动或删除"
                actions={
                    <Button variant="outline" onClick={() => onNavigate('')}>
                        返回全部文件
                    </Button>
                }
            />
        )
    if (entry?.kind === 'file')
        return (
            <>
                <div className="ll-location">{breadcrumb}</div>
                {children}
            </>
        )
    return (
        <UploadDialog topic={topic} folder={path} busy={busy} run={run}>
            {(buttons) => (
                <>
                    <div className="ll-location">
                        {breadcrumb}
                        <div className="ll-actions">
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() => manage({ kind: 'create-folder', topic, folder: path })}
                            >
                                <FolderPlus />
                                新建目录
                            </Button>
                            {buttons}
                        </div>
                    </div>
                    {listing()}
                </>
            )}
        </UploadDialog>
    )
}
