import { Schema } from '@chatluna/schema'
import { schemaFromDocument, SchemaForm } from '@chatluna/ui-schema-form/client'
import { focusAddress, focusHref, type RoutingTabOwner, useLive } from '@chatluna/ui-client/client'
import { Alert, Skeleton } from '@chatluna/ui-kit'
import { catalogPrompt, isReadableTopic } from '../src/shared/catalog.js'

export function Capabilities(owner: RoutingTabOwner) {
    const ns = 'livinglibrary'
    const schema = owner.schemaOf(ns)
    const own = asFields(owner.valueOf(ns))
    const fallback = asFields(owner.inheritedOf(ns))
    const enabled = (own.enabled ?? fallback.enabled) === true
    const restricted = (own.restrictTopics ?? fallback.restrictTopics) === true
    const ids = own.topicIds ?? fallback.topicIds
    const topics = useLive('livinglibrary.topics', undefined, enabled)
    if (!schema) return null
    const declared = schemaFromDocument(schema)!.dict!
    const fields: Record<string, Schema> = { enabled: declared.enabled! }
    if (enabled) fields.restrictTopics = declared.restrictTopics!
    if (enabled && restricted && topics.data) {
        const choices = topics.data
            .filter((topic) => isReadableTopic(topic))
            .map((topic) => Schema.const(topic.id).description(topic.name))
        const selection = declared.topicIds!.role('checkbox')
        selection.inner = Schema.union([...choices, Schema.string().hidden()])
        fields.topicIds = selection
    }
    const selectedIds = Array.isArray(ids) ? ids : []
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
            <section aria-label="系统提示词预览" className="space-y-2">
                <h3 className="text-sm font-medium">系统提示词预览</h3>
                {enabled ? (
                    <CatalogPreview topics={topics} ids={restricted ? selectedIds : undefined} />
                ) : <Alert>此规则已关闭知识库功能。</Alert>}
            </section>
        </>
    )
}

function asFields(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? { ...value } : {}
}

function CatalogPreview({ topics, ids }: {
    topics: ReturnType<typeof useLive<'livinglibrary.topics'>>
    ids: string[] | undefined
}) {
    if (topics.error) return <Alert variant="destructive">{topics.error}</Alert>
    if (topics.status === 'offline') return <Alert>与宿主的连接已断开。</Alert>
    if (topics.status === 'missing') return <Alert>知识集服务尚未就绪。</Alert>
    if (!topics.data) return <Skeleton className="h-24 w-full" />
    const text = catalogPrompt(topics.data, ids)
    if (!text) return <Alert>当前规则没有可用的知识集。</Alert>
    return (
        <>
            <p className="text-sm text-muted-foreground">按当前规则预览。工具在实际会话中可用时，会注入以下内容。</p>
            <pre className="ll-prompt">{text}</pre>
        </>
    )
}
