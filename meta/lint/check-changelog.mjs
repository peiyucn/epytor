import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const CATEGORIES = [
  { key: 'added', en: 'Added', zh: '新增功能' },
  { key: 'fixed', en: 'Fixed', zh: '缺陷修复' },
  { key: 'improved', en: 'Improved', zh: '体验优化' },
]

export const NO_CHANGE = {
  en: 'No user-perceivable changes.',
  zh: '无用户可感知的变化。',
}

const LABEL_BY_LANG = {
  en: new Map(CATEGORIES.map((category, index) => [category.en, { ...category, index }])),
  zh: new Map(CATEGORIES.map((category, index) => [category.zh, { ...category, index }])),
}

function normalize(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
}

function validDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function findVersionSection(lines, version) {
  const matches = []
  for (let i = 0; i < lines.length; i++) {
    const heading = /^##\s+\[([^\]]+)\](.*)$/.exec(lines[i])
    if (!heading || heading[1] !== version) continue
    const tail = heading[2].trim()
    const dateMatch = /^-\s+(\d{4}-\d{2}-\d{2})$/.exec(tail)
    const body = []
    let j = i + 1
    while (j < lines.length && !/^##\s+/.test(lines[j])) {
      body.push(lines[j])
      j++
    }
    matches.push({ date: dateMatch ? dateMatch[1] : '', body })
    i = j - 1
  }
  return matches
}

function parseBody(bodyLines, lang) {
  const issues = []
  const nonEmpty = bodyLines.map((line) => line.trim()).filter(Boolean)
  if (nonEmpty.length === 0) {
    return { issues: [`版本段为空；按三类填写，或只写「${NO_CHANGE[lang]}」`], view: null }
  }
  if (nonEmpty.some((line) => line.startsWith(NO_CHANGE[lang]))) {
    if (nonEmpty.length === 1 && nonEmpty[0] === NO_CHANGE[lang]) {
      return { issues, view: { kind: 'none' } }
    }
    issues.push(`「${NO_CHANGE[lang]}」只能单独写在版本标题下，不能和其他内容混用`)
    return { issues, view: null }
  }
  const groups = new Map()
  let current = null
  for (const raw of bodyLines) {
    const line = raw.trimEnd()
    const trimmed = line.trim()
    if (!trimmed) continue
    const heading = /^###\s+(.+?)\s*$/.exec(line)
    if (heading) {
      const category = LABEL_BY_LANG[lang].get(heading[1])
      if (!category) {
        const allowed = CATEGORIES.map((item) => item[lang]).join(' / ')
        issues.push(`不允许的分类标题「### ${heading[1]}」；只能使用 ${allowed}`)
        current = null
        continue
      }
      if (groups.has(category.key)) issues.push(`分类「${heading[1]}」重复`)
      current = category.key
      if (!groups.has(current)) groups.set(current, [])
      continue
    }
    if (/^#{1,6}\s/.test(trimmed)) {
      issues.push(`版本段内不允许标题「${trimmed}」；只能用三类 ### 分类标题`)
      current = null
      continue
    }
    if (current === null) {
      issues.push(`版本标题下必须先写分类标题，或只写「${NO_CHANGE[lang]}」：「${trimmed}」`)
      continue
    }
    groups.get(current).push(line)
  }
  if (groups.size === 0) {
    if (issues.length === 0) issues.push(`版本段缺少分类标题；按三类填写，或只写「${NO_CHANGE[lang]}」`)
    return { issues, view: null }
  }
  const keys = [...groups.keys()]
  const sortedKeys = [...keys].sort((a, b) => {
    return CATEGORIES.findIndex((item) => item.key === a) - CATEGORIES.findIndex((item) => item.key === b)
  })
  if (keys.join(',') !== sortedKeys.join(',')) {
    issues.push('分类顺序错误；应为 新增功能 → 缺陷修复 → 体验优化（EN: Added → Fixed → Improved）')
  }
  const counts = {}
  for (const category of CATEGORIES) {
    if (!groups.has(category.key)) continue
    const bullets = groups.get(category.key).filter((line) => /^-\s+\S/.test(line))
    counts[category.key] = bullets.length
    if (bullets.length === 0) issues.push(`分类「${category[lang]}」下没有条目`)
  }
  return { issues, view: { kind: 'categories', counts } }
}

function checkFile(text, version, lang) {
  const lines = normalize(text).split('\n')
  const matches = findVersionSection(lines, version)
  if (matches.length === 0) {
    return { issues: [`缺少版本段「## [${version}] - YYYY-MM-DD」`], view: null }
  }
  const issues = []
  if (matches.length > 1) issues.push(`版本「${version}」出现多个版本段`)
  if (!validDate(matches[0].date)) issues.push(`版本「${version}」的标题日期应为 YYYY-MM-DD`)
  const parsed = parseBody(matches[0].body, lang)
  return { issues: [...issues, ...parsed.issues], view: parsed.view }
}

export function checkChangelog({ en, zh, version }) {
  const enResult = checkFile(en, version, 'en')
  const zhResult = checkFile(zh, version, 'zh')
  const issues = [
    ...enResult.issues.map((issue) => `EN: ${issue}`),
    ...zhResult.issues.map((issue) => `ZH: ${issue}`),
  ]
  if (enResult.view && zhResult.view) {
    if (enResult.view.kind !== zhResult.view.kind) {
      issues.push('EN/ZH: 一侧写了分类条目，另一侧写了无用户可感知变化')
    } else if (enResult.view.kind === 'categories') {
      for (const category of CATEGORIES) {
        const enCount = enResult.view.counts[category.key]
        const zhCount = zhResult.view.counts[category.key]
        if (enCount === undefined && zhCount === undefined) continue
        if (enCount === undefined || zhCount === undefined) {
          issues.push(`EN/ZH: 分类「${category.zh} / ${category.en}」只在一侧出现`)
          continue
        }
        if (enCount !== zhCount) {
          issues.push(`EN/ZH: 分类「${category.zh} / ${category.en}」条目数不一致（EN ${enCount} / ZH ${zhCount}）`)
        }
      }
    }
  }
  return issues
}

function main() {
  const args = process.argv.slice(2)
  if (args.length !== 3) {
    console.error('用法: node meta/lint/check-changelog.mjs <英文文件> <中文文件> <版本号>')
    process.exit(2)
  }
  const [enFile, zhFile, version] = args
  let en = ''
  let zh = ''
  try {
    en = readFileSync(enFile, 'utf8')
    zh = readFileSync(zhFile, 'utf8')
  } catch (error) {
    console.error(`无法读取 CHANGELOG 文件: ${error.message}`)
    process.exit(2)
  }
  const issues = checkChangelog({ en, zh, version })
  if (issues.length > 0) {
    for (const issue of issues) console.error(`✗ ${issue}`)
    console.error('\nCHANGELOG 结构不符合写法：按 meta/playbooks/release.md 的「文档写法」修改后重试。')
    process.exit(1)
  }
  console.log(`✓ CHANGELOG ${version} 结构通过`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
