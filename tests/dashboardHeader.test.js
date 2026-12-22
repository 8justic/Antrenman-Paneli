import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

test('Dashboard.jsx has no management link', async () => {
  const content = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  assert.equal(content.includes('/yonetim.html'), false)
  assert.equal(content.includes('Yönetim'), false)
  // Lab link should remain behind VITE_LAB_MODE flag
  assert.ok(content.includes('VITE_LAB_MODE'))
  assert.ok(content.includes('/lab'))
})

test('LabApp.jsx has no power references', async () => {
  const content = await fs.readFile(path.resolve('src/lab/LabApp.jsx'), 'utf8')
  // AVAILABILITY array should not have power
  assert.equal(content.includes("key: 'power'"), false)
  assert.equal(content.includes("label: 'Güç'"), false)
  // ZoneCard power call should be removed
  assert.equal(content.includes('title="Güç bölgeleri"'), false)
  assert.equal(content.includes('zones?.power'), false)
  assert.equal(content.includes('available?.power'), false)
  // PeakTable power column should be removed
  assert.equal(content.includes('<th scope="col">Güç</th>'), false)
  assert.equal(content.includes("findPeak(peaks, 'watts'"), false)
  assert.equal(content.includes('formatMetric(power?.value'), false)
  // Text updated
  assert.ok(content.includes('nabız bölgeleri, zirve değerler ve kilometre split'))
  assert.equal(content.includes('nabız/güç bölgeleri'), false)
})

test('Dashboard opens the physician note from a header dialog instead of inline', async () => {
  const dashboard = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  assert.ok(dashboard.includes("import ReadinessDialog from './ReadinessDialog'"))
  assert.ok(dashboard.includes('Spor hekimi notu'))
  assert.ok(dashboard.includes('<ReadinessDialog'))
  assert.equal(dashboard.includes('<ReadinessOverview'), false)
  assert.equal(dashboard.includes("from './ReadinessOverview'"), false)

  const dialog = await fs.readFile(path.resolve('src/components/ReadinessDialog.jsx'), 'utf8')
  assert.ok(dialog.includes('SPOR HEKİMİ DEĞERLENDİRME NOTU'))
  assert.ok(dialog.includes('aria-modal="true"'))
  assert.ok(dialog.includes("event.key === 'Escape'"))
  assert.ok(dialog.includes('hekim-notu-panel'))
})

test('Dashboard passes open state to ReadinessDialog so the physician note can render', async () => {
  const dashboard = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  // ReadinessDialog returns null unless it receives open={true}; without the prop
  // the "Spor hekimi notu" button toggles state that the dialog never sees.
  const renderBlock = dashboard.match(/<ReadinessDialog[\s\S]*?\/>/)
  assert.ok(renderBlock, 'ReadinessDialog render block must exist')
  assert.ok(
    /open=\{readinessDialogOpen\}/.test(renderBlock[0]),
    'ReadinessDialog must receive open={readinessDialogOpen}',
  )
})

test('Yerel Dosyalar sekmesi ve FIT/KML yükleme bileşenleri kaldırıldı', async () => {
  const dashboard = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  assert.equal(dashboard.includes('local-files'), false)
  assert.equal(dashboard.includes('Yerel Dosyalar'), false)
  assert.equal(dashboard.includes('ActivityFileUpload'), false)
  assert.equal(dashboard.includes('ActivityAnalysisView'), false)
  assert.equal(dashboard.includes('analyzeActivity'), false)

  // Sekmeye bağlı bileşenler ve kopya FIT/KML çözümleyicisi de kaldırılmalı.
  // Plan içe/dışa aktarımının kullandığı src/utils/fitParser.js bilinçli olarak korunuyor.
  for (const removed of [
    'src/components/ActivityFileUpload.jsx',
    'src/components/ActivityAnalysisView.jsx',
    'src/utils/activityFileAnalyzer.js',
    'src/components/ActivityFiles.css',
  ]) {
    await assert.rejects(fs.access(path.resolve(removed)), `${removed} hâlâ duruyor`)
  }
  await assert.doesNotReject(fs.access(path.resolve('src/utils/fitParser.js')))
})