import { SchemaForm } from '@chatluna/ui-schema-form/client'
import { focusAddress, focusHref, type RoutingTabOwner, useLive } from '@chatluna/ui-client/client'
import { Alert, Skeleton } from '@chatluna/ui-kit'
import { catalogPrompt } from '../src/shared/catalog.js'

export function Capabilities(owner: RoutingTabOwner) {
    const ns = 'livinglibrary'
    const schema = owner.schemaOf(ns)
    if (!schema) return null
    const own = asFields(owner.valueOf(ns))
    const fallback = asFields(owner.inheritedOf(ns))
    const enabled = own.enabled ?? fallback.enabled ?? false
    // 宿主已用根节点的 label 渲染分区标题，表单只展示字段。
    const root = schema.refs[schema.uid]!
    const meta = { ...root.meta }
    delete meta.label
    const fields = { ...schema, refs: { ...schema.refs, [schema.uid]: { ...root, meta } } }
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
                schema={fields}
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
                {enabled === true ? <CatalogPreview /> : <Alert>此规则已关闭知识库功能。</Alert>}
            </section>
        </>
    )
}

function asFields(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? { ...value } : {}
}

function CatalogPreview() {
    const topics = useLive('livinglibrary.topics')
    if (topics.error) return <Alert variant="destructive">{topics.error}</Alert>
    if (topics.status === 'offline') return <Alert>与宿主的连接已断开。</Alert>
    if (topics.status === 'missing') return <Alert>知识主题服务尚未就绪。</Alert>
    if (!topics.data) return <Skeleton className="h-24 w-full" />
    const text = catalogPrompt(topics.data)
    if (!text) return <Alert>暂无可注入的知识主题。</Alert>
    return (
        <>
            <p className="text-sm text-muted-foreground">按当前规则预览。工具在实际会话中可用时，会注入以下内容。</p>
            <pre className="ll-prompt">{text}</pre>
        </>
    )
}
