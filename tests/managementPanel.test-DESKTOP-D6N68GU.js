import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import vm from 'node:vm'

const filePath = path.resolve('management/yonetim.html')

test('management panel source exists at management/yonetim.html', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  assert.ok(content.length > 10000)
})

test('public/yonetim.html does not exist', async () => {
  const publicPath = path.resolve('public/yonetim.html')
  try {
    await fs.access(publicPath)
    assert.fail('public/yonetim.html should not exist')
  } catch (e) {
    assert.equal(e.code, 'ENOENT')
  }
})

test('panel has no external resources and no dashboard link', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  const staticHrefMatches = content.match(/href="(?!.*\$\{)/g) || []
  assert.equal(staticHrefMatches.length, 0)
  // Check for actual navigation links to /dashboard or /lab (not substrings like "label")
  assert.equal(content.includes('href="/dashboard"'), false)
  assert.equal(content.includes("href='/dashboard'"), false)
  assert.equal(content.includes('href="/lab"'), false)
  assert.equal(content.includes("href='/lab'"), false)
  assert.equal(content.includes('fetch('), false)
  assert.equal(content.includes('XMLHttpRequest'), false)
  assert.ok(content.includes('fitness-dashboard-yonetim-v1'))
})

test('panel has 8 weeks and 40 tasks (in JS template)', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  const weekTemplateMatches = content.match(/id="hafta-\$\{escapeHtml\(week\.id\.slice\(1\)\)\}"/g) || []
  assert.equal(weekTemplateMatches.length, 1)
  const taskTemplateMatches = content.match(/data-task-id="\$\{escapeHtml\(task\.id\)\}"/g) || []
  assert.equal(taskTemplateMatches.length, 1)
  const roadmapMatch = content.match(/const ROADMAP = \[([\s\S]*?)\]\s*(?:;|const|let|var|function|$)/)
  assert.ok(roadmapMatch, 'ROADMAP constant found')
  const roadmapContent = roadmapMatch[1]
  const weekCount = (roadmapContent.match(/id: 'w\d'/g) || []).length
  const taskCount = (roadmapContent.match(/id: 'w\d-t\d'/g) || []).length
  assert.equal(weekCount, 8)
  assert.equal(taskCount, 40)
})

test('panel has print and reset buttons', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  assert.ok(content.includes('id="print-button"'))
  assert.ok(content.includes('id="reset-button"'))
})

test('panel inline script parses and escapeHtml keeps entity encoding intact', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  const match = content.match(/<script>([\s\S]*?)<\/script>/)
  assert.ok(match, 'inline script found')

  const script = match[1]
  assert.doesNotThrow(() => new vm.Script(script, { filename: filePath }))
  assert.ok(script.includes(".replaceAll('&', '&amp;')"))
  assert.ok(script.includes(".replaceAll('<', '&lt;')"))
  assert.ok(script.includes(".replaceAll('>', '&gt;')"))
  assert.ok(script.includes(`.replaceAll('"', '&quot;')`))
  assert.ok(script.includes(`.replaceAll("'", '&#39;')`))
})

test('panel does not reference power/watts as features (only in removal verification context)', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  const lower = content.toLowerCase()
  assert.equal(lower.includes('güç bölgeleri'), false)
})