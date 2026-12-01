import * as React from 'react'
import {
    Button,
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    Label,
    Input,
} from '@chatluna/ui-kit'
import { callAction } from '@chatluna/ui-client/client'
import type {} from '../../src/shared/webui.js'
import type { Topic, LibraryEntry } from '../../src/shared/contracts.js'

export type ManagementRequest =
    | { kind: 'create-topic' }
    | { kind: 'rename-topic'; topic: Topic }
    | { kind: 'create-folder'; topic: Topic; folder: string }
    | { kind: 'move'; topic: Topic; entry: LibraryEntry }
    | { kind: 'delete-topic'; topic: Topic }
    | { kind: 'delete-entry'; topic: Topic; entry: LibraryEntry }
    | { kind: 'discard'; proceed(): void }
    | { kind: 'reload'; proceed(): Promise<void> }

interface Props {
    request: ManagementRequest
    discardsDraft: boolean
    busy: boolean
    run(action: () => Promise<void>): Promise<void>
    onClose(): void
    onCreated(id: string): void
    onDeleted(): void
    onEntryChanged(from: string, to?: string): void
}

interface Details {
    title: string
    description: string
    label?: string
    initialValue?: string
    submit(value: string): Promise<void> | void
}

function describe({ request, onCreated, onDeleted, onEntryChanged }: Props): Details {
    switch (request.kind) {
        case 'create-topic':
            return {
                title: '新建知识集',
                description: '按领域组织资料，例如 Linux 系统、公司制度。',
                label: '知识集名称',
                submit: async (name) => {
                    const result = await callAction('livinglibrary.createTopic', { name })
                    onCreated(result.id)
                },
            }
        case 'rename-topic':
            return {
                title: '重命名知识集',
                description: '知识集内的文档和目录将保留。',
                label: '知识集名称',
                initialValue: request.topic.name ?? '',
                submit: (name) => callAction('livinglibrary.renameTopic', { topic: request.topic.id, name }),
            }
        case 'create-folder':
            return {
                title: '新建目录',
                description: `创建位置：${request.topic.name ?? request.topic.id}/${request.folder}`,
                label: '目录名称，可用 / 创建多层目录',
                submit: (name) =>
                    callAction('livinglibrary.mkdir', {
                        topic: request.topic.id,
                        folder: request.folder,
                        path: name,
                    }),
            }
        case 'move':
            return {
                title: '移动或重命名',
                description: '填写相对于知识集根目录的新路径。目录中的文档会一并移动。',
                label: '目标路径',
                initialValue: request.entry.path,
                submit: async (to) => {
                    await callAction('livinglibrary.move', { topic: request.topic.id, from: request.entry.path, to })
                    onEntryChanged(request.entry.path, to)
                },
            }
        case 'delete-topic':
            return {
                title: '删除整个知识集？',
                description: `“${request.topic.name ?? request.topic.id}”及其中全部目录和文档将被永久删除。`,
                submit: async () => {
                    await callAction('livinglibrary.deleteTopic', { topic: request.topic.id })
                    onDeleted()
                },
            }
        case 'delete-entry':
            return {
                title: `删除${request.entry.kind === 'directory' ? '目录' : '文档'}？`,
                description: `${request.entry.path}${request.entry.kind === 'directory' ? ' 及其全部内容' : ''}将被永久删除。`,
                submit: async () => {
                    await callAction('livinglibrary.remove', { topic: request.topic.id, path: request.entry.path })
                    onEntryChanged(request.entry.path)
                },
            }
        case 'discard':
            return {
                title: '放弃未保存的修改？',
                description: '切换后，当前编辑内容将不会保存。',
                submit: request.proceed,
            }
        case 'reload':
            return {
                title: '放弃草稿并重新加载？',
                description: '成功读取最新正文后，将替换当前未保存的修改。',
                submit: request.proceed,
            }
    }
}

export function ManagementDialogs(props: Props) {
    const { busy, run, onClose } = props
    const details = describe(props)
    const [value, setValue] = React.useState(details.initialValue ?? '')
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) onClose()
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{details.title}</DialogTitle>
                    <DialogDescription>
                        {details.description}
                        {props.discardsDraft && ' 操作成功后将放弃当前文档尚未保存的修改。'}
                    </DialogDescription>
                </DialogHeader>
                <form
                    onSubmit={(event) => {
                        event.preventDefault()
                        void run(async () => {
                            await details.submit(value)
                            onClose()
                        })
                    }}
                >
                    {details.label && (
                        <>
                            <Label className="mb-2" htmlFor="ll-name">
                                {details.label}
                            </Label>
                            <Input
                                id="ll-name"
                                autoFocus
                                value={value}
                                disabled={busy}
                                onChange={(event) => setValue(event.target.value)}
                            />
                        </>
                    )}
                    <DialogFooter className="mt-4">
                        <Button variant="outline" type="button" disabled={busy} onClick={onClose}>
                            取消
                        </Button>
                        <Button
                            type="submit"
                            variant={details.label ? 'default' : 'destructive'}
                            disabled={busy || Boolean(details.label && !value.trim())}
                        >
                            {details.label ? '确定' : '确认'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
