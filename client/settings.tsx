import * as React from 'react'
import { createPortal } from 'react-dom'
import { SaveIcon, Undo2Icon } from 'lucide-react'
import { PromptPanel } from './prompt-preview.js'
import { Alert, Button, ButtonLabel, Skeleton } from '@chatluna/ui-kit'
import { toast, useAction, useDirtyGuard, useLive, useLocale } from '@chatluna/ui-client/client'
import { deepEqual, SchemaForm, useFormValidation } from '@chatluna/ui-schema-form/client'
import type { PluginDocument } from '@chatluna/runtime-webui'

interface SettingsProps {
    toolbar: HTMLDivElement | null
}

export function Settings({ toolbar }: SettingsProps) {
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
        <section className="mx-auto w-full min-w-0 max-w-3xl">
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
            <fieldset disabled={save.pending} className="mb-3 min-w-0">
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
            <PromptPanel />
        </section>
    )
}
