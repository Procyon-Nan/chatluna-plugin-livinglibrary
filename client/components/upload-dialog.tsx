import * as React from 'react'
import { Upload, Folder, ChevronDown, FileText } from 'lucide-react'
import {
    Button,
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    Checkbox,
    Label,
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@chatluna/ui-kit'
import { callAction, toast } from '@chatluna/ui-client/client'
import type {} from '../../src/shared/webui.js'
import { findEntry } from './file-tree.js'
import type { Topic } from '../../src/shared/contracts.js'
import { MAX_FILE_BYTES, MAX_UPLOAD_BYTES, MAX_UPLOAD_FILES } from '../../src/shared/limits.js'

interface Props {
    topic: Topic
    busy: boolean
    run(action: () => Promise<void>): Promise<void>
    children(buttons: React.ReactNode, choose: (folder: string, directory?: boolean) => void): React.ReactNode
}

/** 上传入口与拖放区域共用一份待上传状态。 */
export function UploadDialog({ topic, busy, run, children }: Props) {
    const [folder, setFolder] = React.useState('')
    const destinationExists = !folder || findEntry(topic.entries, folder)?.kind === 'directory'
    const [uploads, setUploads] = React.useState<File[]>([])
    const [overwrite, setOverwrite] = React.useState(false)
    const [dragging, setDragging] = React.useState(false)
    const dragDepth = React.useRef(0)
    const fileInput = React.useRef<HTMLInputElement>(null)
    const folderInput = React.useRef<HTMLInputElement>(null)
    function chooseFiles(files: FileList | File[]) {
        const selected = Array.from(files)
        if (selected.length === 0) return
        if (selected.some((file) => !file.name.toLowerCase().endsWith('.md'))) {
            toast.error('请仅选择 .md 格式的文档。上传目录时，目录内也应全部为 Markdown 文档。')
            return
        }
        if (
            selected.length > MAX_UPLOAD_FILES ||
            selected.some((file) => file.size > MAX_FILE_BYTES) ||
            selected.reduce((total, file) => total + file.size, 0) > MAX_UPLOAD_BYTES
        ) {
            toast.error('每批最多 100 份文档、总计 10 MiB；单份文档最大 2 MiB。')
            return
        }
        setOverwrite(false)
        setUploads(selected)
    }

    async function upload() {
        const files = await Promise.all(
            uploads.map(async (file) => ({
                path: file.webkitRelativePath || file.name,
                content: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()),
            })),
        )
        await callAction('livinglibrary.upload', { topic: topic.id, folder, files, overwrite })
        setUploads([])
        toast.success(`已导入 ${files.length} 份文档，知识集索引已更新。`)
    }

    function selectFiles(event: React.ChangeEvent<HTMLInputElement>) {
        if (event.target.files) chooseFiles(event.target.files)
        event.target.value = ''
    }

    function choose(folder: string, directory = false) {
        setFolder(folder)
        const input = directory ? folderInput : fileInput
        input.current?.click()
    }

    const buttons = (
        <div className="ll-upload-buttons">
            <Button disabled={busy} onClick={() => choose('')}>
                <Upload />
                上传文档
            </Button>
            <DropdownMenu>
                <DropdownMenuTrigger render={<Button disabled={busy} size="icon" aria-label="更多上传方式" />}>
                    <ChevronDown />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => choose('', true)}>
                        <Folder />
                        上传目录
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )

    return (
        <div
            className="ll-files"
            onDragEnter={(event) => {
                if (busy || !event.dataTransfer.types.includes('Files')) return
                event.preventDefault()
                dragDepth.current++
                setDragging(true)
            }}
            onDragLeave={() => {
                dragDepth.current = Math.max(0, dragDepth.current - 1)
                if (!dragDepth.current) setDragging(false)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
                event.preventDefault()
                dragDepth.current = 0
                setDragging(false)
                if (!busy) {
                    setFolder('')
                    chooseFiles(event.dataTransfer.files)
                }
            }}
        >
            {children(buttons, choose)}
            {dragging && (
                <div className="ll-drop-hint">
                    <Upload />
                    松开以导入 Markdown 文档
                </div>
            )}
            <input ref={fileInput} hidden type="file" accept=".md" multiple onChange={selectFiles} />
            <input ref={folderInput} hidden type="file" multiple {...{ webkitdirectory: '' }} onChange={selectFiles} />
            <Dialog
                open={uploads.length > 0}
                onOpenChange={(open) => {
                    if (!open && !busy) setUploads([])
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>导入 {uploads.length} 份文档</DialogTitle>
                        <DialogDescription>
                            {destinationExists
                                ? `保存到 ${topic.name ?? topic.id}/${folder}，保留文件名与已有目录层级。`
                                : '目标目录已移动或删除，请重新选择上传位置。'}
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="ll-upload-list">
                        {uploads.map((file, i) => (
                            <li key={i}>
                                <FileText size={15} />
                                <span>{file.webkitRelativePath || file.name}</span>
                                <small>{Math.ceil(file.size / 1024)} KB</small>
                            </li>
                        ))}
                    </ul>
                    <Label className="ll-actions">
                        <Checkbox checked={overwrite} disabled={busy} onCheckedChange={setOverwrite} />
                        覆盖同名文档
                    </Label>
                    <DialogFooter>
                        <Button variant="outline" disabled={busy} onClick={() => setUploads([])}>
                            取消
                        </Button>
                        <Button disabled={busy || !destinationExists} onClick={() => void run(upload)}>
                            {busy ? '正在导入…' : '开始导入'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
