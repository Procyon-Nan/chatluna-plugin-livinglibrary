import * as React from 'react'
import { BookOpen, ChevronsUpDown } from 'lucide-react'
import { Button, Picker } from '@chatluna/ui-kit'
import type { Topic } from '../../src/shared/contracts.js'

interface Props {
    topics: Topic[]
    selected: Topic
    busy: boolean
    onSelect(id: string): void
}

export function TopicPicker({ topics, selected, busy, onSelect }: Props) {
    const [open, setOpen] = React.useState(false)
    return (
        <div className="ll-topic-picker">
            <Picker
                open={open}
                onOpenChange={setOpen}
                selected={[selected.id]}
                groups={[{ id: 'topics', label: '' }]}
                items={topics.map((topic) => ({
                    group: 'topics',
                    value: topic.id,
                    label: topic.name ?? topic.id,
                    detail: topic.error ? '索引异常' : `${topic.documents} 份文档`,
                    icon: <BookOpen />,
                }))}
                placeholder="查找主题"
                empty="没有匹配的主题"
                trigger={
                    <Button
                        variant="outline"
                        disabled={busy}
                        aria-label={`切换知识主题，当前为${selected.name ?? selected.id}`}
                    >
                        <BookOpen />
                        <span>{selected.name ?? selected.id}</span>
                        <ChevronsUpDown />
                    </Button>
                }
                onSelect={(id) => {
                    setOpen(false)
                    if (id !== selected.id) onSelect(id)
                }}
            />
        </div>
    )
}
