import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const REQUIRED_SECTIONS = [
  '为什么',
  '改了什么',
  '没改什么',
  '证据',
  '风险',
  '未验证项',
  'Playbook',
  '重构方案',
  '发布前审计',
]

const HTML_COMMENT_START = '<!--'
const HTML_COMMENT_END = '-->'
const BLOCK_HTML_COMMENT_START = /^ {0,3}<!--/
const FENCE_START = /^ {0,3}(`{3,}|~{3,})/
const FENCE_END = /^ {0,3}(`{3,}|~{3,})[ \t]*$/

function fenceOpening(line) {
  return FENCE_START.exec(line)?.[1] ?? ''
}

function fenceClosing(line, fence) {
  const marker = FENCE_END.exec(line)?.[1]
  return Boolean(marker) && marker[0] === fence[0] && marker.length >= fence.length
}

function stripBlockComments(line, inComment) {
  let text = line
  if (inComment) {
    const end = text.indexOf(HTML_COMMENT_END)
    if (end === -1) return { text: '', inComment: true }
    text = text.slice(end + HTML_COMMENT_END.length)
  }
  while (BLOCK_HTML_COMMENT_START.test(text)) {
    const start = text.indexOf(HTML_COMMENT_START) + HTML_COMMENT_START.length
    const end = text.indexOf(HTML_COMMENT_END, start)
    if (end === -1) return { text: '', inComment: true }
    text = text.slice(end + HTML_COMMENT_END.length)
  }
  return { text, inComment: false }
}

export function checkPrBody(markdown) {
  const issues = []
  const sections = new Map()
  let current = ''
  let fence = ''
  let inComment = false
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    if (fence) {
      if (current) sections.get(current).push(line)
      if (fenceClosing(line, fence)) fence = ''
      continue
    }
    if (inComment || BLOCK_HTML_COMMENT_START.test(line)) {
      const stripped = stripBlockComments(line, inComment)
      inComment = stripped.inComment
      if (current && stripped.text.trim() !== '') sections.get(current).push(stripped.text)
      continue
    }
    const opening = fenceOpening(line)
    if (opening) {
      fence = opening
      if (current) sections.get(current).push(line)
      continue
    }
    const heading = /^##\s+(.+?)\s*$/.exec(line)
    if (heading) {
      current = heading[1].trim()
      sections.set(current, [])
      continue
    }
    if (current) sections.get(current).push(line)
  }
  for (const name of REQUIRED_SECTIONS) {
    if (!sections.has(name)) {
      issues.push(`缺少「## ${name}」`)
      continue
    }
    const body = sections.get(name).join('\n').trim()
    if (body === '' || body === '_No response_') issues.push(`「## ${name}」没有填写`)
  }
  return issues
}

function main() {
  const fileFlag = process.argv.indexOf('--file')
  const file = fileFlag >= 0 ? process.argv[fileFlag + 1] : ''
  let body = process.env.PR_BODY
  if (file) {
    try {
      body = readFileSync(file, 'utf8')
    } catch (error) {
      console.error(`无法读取 PR 说明文件: ${error.message}`)
      process.exit(2)
    }
  }
  if (body === undefined) {
    console.error('缺少 PR_BODY 环境变量或 --file <路径>')
    process.exit(2)
  }
  const issues = checkPrBody(body)
  if (issues.length > 0) {
    for (const issue of issues) console.error(`✗ ${issue}`)
    console.error(`\nPR 说明缺字段：按 .github/PULL_REQUEST_TEMPLATE.md 补全后重试。`)
    process.exit(1)
  }
  console.log(`✓ PR 说明字段齐全（${REQUIRED_SECTIONS.length} 节）`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
