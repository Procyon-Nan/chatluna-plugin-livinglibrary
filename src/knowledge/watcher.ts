import { watch } from 'node:fs'
import { INDEX_FILE } from '../shared/limits.js'

/** 只合并文件事件并报告主题 ID；业务状态由 Library 管理。 */
export function watchTopics(root: string, changed: (id: string) => void, report: (error: Error) => void) {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const watcher = watch(root, { recursive: true }, (_, filename) => {
        if (!filename) return
        const parts = String(filename).split(/[\\/]/)
        const id = parts[0]!
        const leaf = parts.at(-1)!
        if ((leaf.startsWith('.') && leaf !== '.topic.json') || leaf.toLowerCase() === INDEX_FILE) return
        clearTimeout(timers.get(id))
        timers.set(
            id,
            setTimeout(() => {
                timers.delete(id)
                changed(id)
            }, 200),
        )
    })
    watcher.on('error', report)
    return () => {
        watcher.close()
        for (const timer of timers.values()) clearTimeout(timer)
        timers.clear()
    }
}
