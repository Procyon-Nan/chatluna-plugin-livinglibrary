import * as React from 'react'
import { createPortal } from 'react-dom'
import { SaveIcon, Undo2Icon } from 'lucide-react'
import { Alert, Button, ButtonLabel, Skeleton } from '@chatluna/ui-kit'
import { toast, useAction, useDirtyGuard, useLive, useLocale } from '@chatluna/ui-client/client'
import { deepEqual, SchemaForm, useFormValidation } from '@chatluna/ui-schema-form/client'
import type { PluginDocument } from '@chatluna/runtime-ui'
import { catalogPrompt } from '../src/shared/catalog.js'
import { PageOutline } from './components/page-outline.js'

const storageSection = { id: 'livinglibrary-settings-storage', title: '知识库存储' }
const previewSection = { id: 'livinglibrary-settings-prompt', title: '系统提示词预览' }

interface SettingsProps {
    toolbar: HTMLDivElement | null
}

type TopicsState = ReturnType<typeof useLive<'livinglibrary.topics'>>

export function Settings({ toolbar, topics }: SettingsProps & { topics: TopicsState }) {
    return (
        <section className="mx-auto grid w-full max-w-5xl gap-y-6 pb-10 @3xl:grid-cols-[minmax(0,1fr)_11rem] @3xl:gap-x-12">
            <PageOutline items={[storageSection, previewSection]} />
            <div className="min-w-0 space-y-8 @3xl:col-start-1 @3xl:row-start-1">
                <SettingsSection {...storageSection}>
                    <StorageSettings toolbar={toolbar} />
                </SettingsSection>
                <SettingsSection {...previewSection}>
                    <CatalogPreview topics={topics} />
                </SettingsSection>
            </div>
        </section>
    )
}

function SettingsSection({ id, title, children }: React.PropsWithChildren<typeof storageSection>) {
    return (
        <section aria-labelledby={id} className="space-y-4">
            <h2 id={id} tabIndex={-1} className="scroll-mt-[calc(var(--page-header-height)+1rem)] text-xl font-semibold tracking-tight">
                {title}
            </h2>
            {children}
        </section>
    )
}

function CatalogPreview({ topics }: { topics: TopicsState }) {
    if (topics.error) return <Alert variant="destructive">{topics.error}</Alert>
    if (topics.status === 'offline') return <Alert>与宿主的连接已断开。</Alert>
    if (topics.status === 'missing') return <Alert>知识集服务尚未就绪。</Alert>
    if (!topics.data) return <Skeleton className="h-24 w-full" />
    const text = catalogPrompt(topics.data)
    if (!text) return <Alert>当前没有可用的知识集。</Alert>
    return (
        <>
            <p className="text-sm text-muted-foreground">此处展示全部可用知识集。每份对话设置决定实际注入的范围。</p>
            <pre className="whitespace-pre-wrap wrap-anywhere rounded-md bg-muted p-4">{text}</pre>
        </>
    )
}

function StorageSettings({ toolbar }: SettingsProps) {
    const entry = useLive('livinglibrary.settingsEntry')
    if (entry.data)
        return (
            <>
                {entry.error && <Alert variant="destructive">{entry.error}</Alert>}
                <InstanceForm key={entry.data} id={entry.data} toolbar={toolbar} />
            </>
        )
    if (entry.error) return <Alert variant="destructive">{entry.error}</Alert>
    if (entry.status === 'offline') return <Alert>与宿主的连接已断开。</Alert>
    if (entry.status === 'missing') return <Alert>插件配置服务尚未就绪。</Alert>
    if (entry.status === 'ready') return <Alert>当前插件实例没有可编辑的宿主配置。</Alert>
    return <Skeleton className="h-32 w-full" />
}

function InstanceForm({ id, toolbar }: SettingsProps & { id: string }) {
    const { active: locale } = useLocale()
    const runtime = useLive('plugins.runtime', { id, locale })
    const document = useLive('plugins.document', { id })
    const validation = useFormValidation()
    const [draft, setDraft] = React.useState<{ base: PluginDocument; values: PluginDocument['values'] }>()

    useDirtyGuard(Boolean(draft))

    function discard() {
        setDraft(undefined)
        validation.reset()
    }
    const save = useAction('plugins.save', {
        onSuccess: () => {
            discard()
            toast.success('插件配置已保存。')
        },
    })
    const error = runtime.error || document.error || runtime.data?.error
    if (error) return <Alert variant="destructive">{error}</Alert>
    if (runtime.status === 'missing' || document.status === 'missing') return <Alert>宿主插件配置服务尚未就绪。</Alert>
    if (!runtime.data || !document.data) return <Skeleton className="h-32 w-full" />
    if (!runtime.data.schema) return <Alert>宿主尚未提供该实例的配置表单。</Alert>

    const base = draft?.base ?? document.data
    function change(values: PluginDocument['values']) {
        setDraft(deepEqual(values, base.values) ? undefined : { base, values })
    }
    function submit() {
        if (draft && validation.attempt()) void save({ id, config: draft.values, revision: draft.base.revision })
    }
    return (
        <>
            {toolbar &&
                createPortal(
                    <>
                        <Button
                            variant="outline"
                            size="sm"
                            title="放弃更改"
                            aria-label="放弃更改"
                            disabled={!draft || save.pending}
                            onClick={discard}
                        >
                            <Undo2Icon className="sm:hidden" />
                            <ButtonLabel>放弃更改</ButtonLabel>
                        </Button>
                        <Button
                            size="sm"
                            title="保存更改"
                            aria-label="保存更改"
                            disabled={!draft || save.pending || save.offline}
                            onClick={submit}
                        >
                            <SaveIcon className="sm:hidden" />
                            <ButtonLabel>保存更改</ButtonLabel>
                        </Button>
                    </>,
                    toolbar,
                )}
            <fieldset disabled={save.pending} className="min-w-0">
                <SchemaForm
                    schema={runtime.data.schema}
                    formId={`plugin:${id}`}
                    initial={base.values}
                    value={draft?.values ?? base.values}
                    credentials={base.credentials}
                    validation={validation}
                    onChange={change}
                />
            </fieldset>
        </>
    )
}
