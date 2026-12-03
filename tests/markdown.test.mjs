import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDocument } from '../lib/knowledge/markdown.js'
import { buildTopicSnapshot, fileLink } from '../lib/knowledge/topic-index.js'
import { searchTopics } from '../lib/knowledge/search.js'
import { decodeReference } from '../lib/knowledge/reader.js'

test('正文搜索保留完整关键词，前后各取 100 字符并按一级、二级标题截断', () => {
    function excerpt(content, query) {
        const topic = buildTopicSnapshot('test', '示例', [{ kind: 'file', name: '文档.md', path: '文档.md', content }])
        return searchTopics([topic], query).hits[0].excerpt
    }
    const term = '关键'.repeat(75)
    assert.equal(excerpt('前'.repeat(2000) + term + '后'.repeat(2000), term),
        '…' + '前'.repeat(100) + term + '后'.repeat(100) + '…')

    const section = '## 报销\n正文命中\n### 示例\n```sh\n# 注释\n```'
    assert.equal(excerpt('# 上一节\n' + section + '\n# 下一节\n其他正文', '正文命中'), section)
    assert.equal(excerpt('前言\n\n' + section + '\n## 下一节', '报销'), section)

    const parent = '# 出差规定\n## 住宿\n住宿正文\n## 交通\n交通正文'
    assert.equal(excerpt(parent + '\n# 下一章\n其他正文', '出差规定'), parent)
    const nested = '\n## 住宿\n' + '文'.repeat(120)
    assert.equal(excerpt('# 出差规定' + nested, '出差规定'), '# 出差规定' + nested.slice(0, 100) + '…')
    assert.equal(excerpt('前言命中\n\n' + parent, '前言命中'), '前言命中')

    const title = '标题' + '甲'.repeat(120) + '命中' + '乙'.repeat(120) + '\n===='
    assert.equal(excerpt('前言\n\n' + title + '\n' + '文'.repeat(160), '命中'),
        title + '\n' + '文'.repeat(99) + '…')
})

test('解析 H1/H2：排除文件头、围栏、引用与深标题，保留前言及重复标题的准确范围', () => {
    const source = [
        '---',
        'title: 元数据',
        '---',
        '',
        '前言',
        '',
        '# **Linux**',
        '一级正文',
        '',
        '## 安装',
        '首次安装',
        '### 子标题',
        '子标题正文',
        '```sh',
        '# 注释',
        '## 代码注释',
        '```',
        '',
        '> # 引用中的标题',
        '',
        '## 安装',
        '另一个安装段落',
        '',
        'Setext 标题',
        '===',
        '尾部',
    ].join('\r\n')
    const doc = parseDocument(source)
    assert.deepEqual(
        doc.headings.map((h) => [h.title, h.level, h.anchor]),
        [
            ['Linux', 1, 'linux'],
            ['安装', 2, '安装'],
            ['安装', 2, '安装-1'],
            ['Setext 标题', 1, 'setext-标题'],
        ],
    )
    for (const heading of doc.headings) assert.ok(doc.content.slice(heading.start, heading.end).length > 0)
    const firstInstall = doc.headings[1]
    const section = doc.content.slice(firstInstall.start, firstInstall.end)
    assert.match(section, /子标题正文/)
    assert.match(section, /## 代码注释/)
    assert.doesNotMatch(section, /另一个安装段落/)
    assert.match(doc.content.slice(0, doc.headings[0].start), /前言/)
    assert.equal(parseDocument('没有标题的正文').headings.length, 0)
    const path = '中文 目录/使用率100% #说明(一)[示例].md'
    const reference = fileLink(path, '章节')
    assert.match(reference, /中文%20目录/)
    assert.deepEqual(decodeReference(reference), { path, anchor: '章节' })
})
