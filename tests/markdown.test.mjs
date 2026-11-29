import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDocument } from '../lib/knowledge/markdown.js'
import { fileLink } from '../lib/knowledge/topic-index.js'
import { decodeReference } from '../lib/knowledge/reader.js'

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
