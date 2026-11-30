import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'

const gitExecutable = process.env.GIT_EXECUTABLE || 'git'
const ignoredExtensions = new Set(['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.exe', '.zip', '.rar'])
const secretPatterns = [
  /gh[pousr]_[A-Za-z0-9_]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /glpat-[A-Za-z0-9_-]{20,}/g,
  /sk-[A-Za-z0-9_-]{20,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /AIza[0-9A-Za-z_-]{20,}/g,
  /xox[baprs]-[A-Za-z0-9-]{10,}/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
]

function getTrackedFiles() {
  try {
    return execFileSync(gitExecutable, ['ls-files', '-z'], { encoding: 'buffer' })
      .toString('utf8')
      .split('\0')
      .filter(Boolean)
  } catch (error) {
    console.error('İzlenen dosyalar okunamadı. Git kurulumu ve GIT_EXECUTABLE değişkenini kontrol edin.')
    throw error
  }
}

function lineNumber(value, index) {
  return value.slice(0, index).split('\n').length
}

function isSafeIntervalsPlaceholder(value) {
  return value === '' || value === 'your_api_key' || value === 'your_intervals_icu_api_key'
}

const findings = []

for (const file of getTrackedFiles()) {
  const extension = file.includes('.') ? `.${file.split('.').pop().toLowerCase()}` : ''
  if (ignoredExtensions.has(extension)) continue

  const content = await fs.readFile(file)
  if (content.includes(0)) continue
  const text = content.toString('utf8')

  for (const pattern of secretPatterns) {
    pattern.lastIndex = 0
    for (const match of text.matchAll(pattern)) {
      findings.push(`${file}:${lineNumber(text, match.index)} olası gizli değer`)
    }
  }

  const intervalsPattern = /INTERVALS_API_KEY\s*=\s*([^\s#'"`]+)/g
  for (const match of text.matchAll(intervalsPattern)) {
    if (!isSafeIntervalsPlaceholder(match[1])) {
      findings.push(`${file}:${lineNumber(text, match.index)} olası Intervals.icu API anahtarı`)
    }
  }
}

if (findings.length > 0) {
  console.error('Sır taraması başarısız oldu. Değeri terminale yazmadan dosyadan kaldırın:')
  for (const finding of findings) console.error(`- ${finding}`)
  process.exitCode = 1
} else {
  console.log('Sır taraması geçti: izlenen dosyalarda olası anahtar bulunmadı.')
}
