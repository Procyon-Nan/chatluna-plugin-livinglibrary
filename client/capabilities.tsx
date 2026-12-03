import { Schema } from '@chatluna/schema'
import { schemaFromDocument, SchemaForm } from '@chatluna/ui-schema-form/client'
import { focusAddress, focusHref, type RoutingTabOwner, useLive } from '@chatluna/ui-client/client'
import { Alert, Skeleton } from '@chatluna/ui-kit'
import { isReadableTopic } from '../src/shared/catalog.js'

export function Capabilities(owner: RoutingTabOwner) {
    const ns = 'livinglibrary'
    const schema = owner.schemaOf(ns)
    const own = asFields(owner.valueOf(ns))
    const fallback = asFields(owner.inheritedOf(ns))
    const enabled = (own.enabled ?? fallback.enabled) === true
    const topics = useLive('livinglibrary.topics', undefined, enabled)
    if (!schema) return null
    const declared = schemaFromDocument(schema)!.dict!
    const fields: Record<string, Schema> = { enabled: declared.enabled! }
    if (enabled) fields.allowWrite = declared.allowWrite!
    if (enabled && topics.data) {
        const choices = topics.data
            .filter((topic) => isReadableTopic(topic))
            .map((topic) => Schema.const(topic.id).description(topic.name))
        const selection = declared.topicIds!.role('checkbox')
        selection.inner = Schema.union([...choices, Schema.string().hidden()])
        fields.topicIds = selection
    }
    const formId = 'routing:livinglibrary'
    const sources: Record<string, { label: string; href: string }> = {}
    for (const [path, source] of Object.entries(owner.inheritedSourcesOf(ns))) {
        if (source === 'default') continue
        const params = new URLSearchParams({ tab: 'capabilities', rule: source.id })
        sources[path] = { label: source.name, href: focusHref(`/routing?${params}`, focusAddress(formId, path)) }
    }
    return (
        <>
            <SchemaForm
                formId={formId}
                schema={Schema.object(fields)}
                validation={owner.validation}
                value={own}
                initial={owner.initialOf(ns) ?? {}}
                fallback={fallback}
                fallbackLabel={owner.inheritedLabel}
                fallbackSources={sources}
                {...(owner.inheritedReset !== undefined && { fallbackReset: owner.inheritedReset })}
                {...(owner.onNavigate && { onNavigate: owner.onNavigate })}
                locale={owner.locale}
                onChange={(next) => owner.onChange(ns, next)}
            />
            {enabled && (topics.error || topics.status === 'offline' || topics.status === 'missing') && (
                <Alert variant="destructive">{topics.error || '无法加载知识集列表。'}</Alert>
            )}
            {enabled && topics.status === 'loading' && <Skeleton className="h-8 w-full" />}
        </>
    )
}

function asFields(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? { ...value } : {}
}
