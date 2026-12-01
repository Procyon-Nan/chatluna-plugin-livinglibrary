import type { Topic } from './contracts.js'

export function isReadableTopic(topic: Topic, ids?: readonly string[]): topic is Topic & { name: string } {
    return topic.error === null && topic.name !== null && (!ids?.length || ids.includes(topic.id))
}

export function catalogPrompt(topics: Topic[], ids?: readonly string[]): string {
    const available = topics.filter((topic) => isReadableTopic(topic, ids))
    if (available.length === 0) return ''
    const lines = [
        '<LivingLibrary_guide>',
        'LivingLibrary gives you access to the knowledge collections listed below. When your conversation with the user touches on topics covered by a collection, use the living_library_* tools as needed to look up specific information in that collection and draw on it in your reply.',
    ]
    for (const topic of available) {
        lines.push('', `- ${topic.name}`)
        topic.entries.forEach((entry, index) => {
            const branch = index === topic.entries.length - 1 ? '└──' : '├──'
            lines.push(`  ${branch} ${entry.name}${entry.kind === 'directory' ? '/' : ''}`)
        })
    }
    lines.push('</LivingLibrary_guide>')
    return lines.join('\n')
}
