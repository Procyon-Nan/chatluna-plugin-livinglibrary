import { useLive } from '@chatluna/ui-client/client'
import { Alert, Skeleton } from '@chatluna/ui-kit'
import type {} from '../src/shared/webui.js'

const messages = {
    disabled: '系统提示词注入已关闭。',
    unavailable: '当前读取工具不可用。',
    empty: '尚无可注入的知识主题。创建主题后，这里会显示对应的提示词。',
}

export function PromptPanel() {
    const live = useLive('livinglibrary.prompt')
    if (live.error) return <Alert variant="destructive">{live.error}</Alert>
    if (live.status === 'offline') return <Alert>与宿主的连接已断开。</Alert>
    if (live.status === 'missing') return <Alert>提示词或工具服务尚未就绪。</Alert>
    if (!live.data) return <Skeleton className="h-24 w-full" />
    if (live.data.status !== 'active') return <Alert>{messages[live.data.status]}</Alert>
    return (
        <section aria-label="当前注入的系统提示词">
            <h3 className="ll-section-label">当前注入的系统提示词</h3>
            <p className="ll-muted">使用默认工具配置的 Bot 会收到以下内容。</p>
            <pre className="ll-prompt">{live.data.text}</pre>
        </section>
    )
}
