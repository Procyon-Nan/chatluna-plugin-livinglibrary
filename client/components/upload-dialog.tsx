import * as React from 'react'
import { Upload, Folder } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@chatluna/ui-kit'
import { callAction, toast } from '@chatluna/ui-client/client'
import type {} from '../../src/shared/webui.js'
import type { Topic } from '../../src/shared/contracts.js'
import { MAX_FILE_BYTES, MAX_UPLOAD_BYTES, MAX_UPLOAD_FILES } from '../../src/shared/limits.js'

interface Props {
    topic: Topic | undefined
    folder: string
    busy: boolean
    disabled: boolean
    run(action: () => Promise<void>): Promise<void>
    children(buttons: React.ReactNode): React.ReactNode
}

/** 上传入口与拖放区域共用一份待上传状态。 */
export function UploadDialog({ topic, folder, busy, disabled, run, children }: Props) {
    const [uploads, setUploads] = React.useState<File[]>([])
    const [overwrite, setOverwrite] = React.useState(false)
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
        if (!topic) return
        const files = await Promise.all(
            uploads.map(async (file) => ({
                path: file.webkitRelativePath || file.name,
                content: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()),
            })),
        )
        await callAction('livinglibrary.upload', { topic: topic.id, folder, files, overwrite })
        setUploads([])
        toast.success(`已导入 ${files.length} 份文档，主题索引已更新。`)
    }

    const buttons = (
        <>
            <Button variant="outline" onClick={() => folderInput.current?.click()} disabled={busy || disabled}>
                <Folder />
                上传目录
            </Button>
            <Button onClick={() => fileInput.current?.click()} disabled={busy || disabled}>
                <Upload />
                上传文档
            </Button>
        </>
    )
    return (
        <main
            className="ll-content"
            onDragOver={(event) => {
                if (topic && !disabled) event.preventDefault()
            }}
            onDrop={(event) => {
                event.preventDefault()
                if (topic && !busy && !disabled) chooseFiles(event.dataTransfer.files)
            }}
        >
            {children(buttons)}
            <input
                ref={fileInput}
                hidden
                type="file"
                accept=".md"
                multiple
                onChange={(event) => {
                    if (event.target.files) chooseFiles(event.target.files)
                    event.target.value = ''
                }}
            />
            <input
                ref={folderInput}
                hidden
                type="file"
                multiple
                {...{ webkitdirectory: '' }}
                onChange={(event) => {
                    if (event.target.files) chooseFiles(event.target.files)
                    event.target.value = ''
                }}
            />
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
                            保存到 {topic?.name ?? topic?.id}/{folder}，保留文件名与已有目录层级。
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="ll-upload-list">
                        {uploads.map((file, i) => (
                            <li key={i}>{file.webkitRelativePath || file.name}</li>
                        ))}
                    </ul>
                    <label className="ll-checkbox">
                        <input
                            type="checkbox"
                            checked={overwrite}
                            disabled={busy}
                            onChange={(event) => setOverwrite(event.target.checked)}
                        />
                        覆盖同名文档
                    </label>
                    <div className="ll-dialog-actions">
                        <Button variant="outline" disabled={busy} onClick={() => setUploads([])}>
                            取消
                        </Button>
                        <Button disabled={busy} onClick={() => void run(upload)}>
                            {busy ? '正在导入…' : '开始导入'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </main>
    )
}
