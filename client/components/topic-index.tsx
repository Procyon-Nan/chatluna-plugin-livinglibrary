import { INDEX_FILE } from '../../src/shared/limits.js'

export function TopicIndex({ content }: { content: string }) {
    return (
        <div className="ll-index">
            <h3>{INDEX_FILE}</h3>
            <p className="ll-muted">由插件自动生成，包含目录、文件和一至二级标题。</p>
            <pre>{content}</pre>
        </div>
    )
}
