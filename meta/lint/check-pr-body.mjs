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

function withoutHtmlComments(markdown) {
  const source = markdown.replace(/\r\n?/g, '\n')
  let output = ''
  let index = 0
  let commentStart = -1
  while (index < source.length) {
    if (commentStart !== -1) {
      const end = source.indexOf('-->', index)
      if (end === -1) {
        output += source.slice(commentStart)
        break
      }
      commentStart = -1
      index = end + 3
      continue
    }
    const start = source.indexOf('<!--', index)
    if (start === -1) {
      output += source.slice(index)
      break
    }
    output += source.slice(index, start)
    commentStart = start
    index = start + 4
  }
  return output
}

export function checkPrBody(markdown) {
  const issues = []
  const sections = new Map()
  let current = ''
  for (const line of withoutHtmlComments(markdown).split('\n')) {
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
