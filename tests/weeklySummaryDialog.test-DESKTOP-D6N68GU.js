import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

test('weekly summary dialog allows free date entry without min/max locks', async () => {
  const content = await fs.readFile(path.resolve('src/components/WeeklySummaryDialog.jsx'), 'utf8')
  const startSection = content.slice(
    content.indexOf('<span>Başlangıç</span>'),
    content.indexOf('<span>Bitiş</span>'),
  )
  const endSection = content.slice(
    content.indexOf('<span>Bitiş</span>'),
    content.indexOf('weekly-summary-range-reset'),
  )

  assert.ok(startSection.length > 0)
  assert.ok(endSection.length > 0)
  assert.equal(startSection.includes('max='), false)
  assert.equal(endSection.includes('min='), false)
  assert.ok(startSection.includes('onRangeStartChange'))
  assert.ok(endSection.includes('onRangeEndChange'))
})

test('weekly summary dialog previews the selected period and record counts', async () => {
  const content = await fs.readFile(path.resolve('src/components/WeeklySummaryDialog.jsx'), 'utf8')
  assert.ok(content.includes('weekly-summary-range-preview'))
  assert.ok(content.includes('weekly-summary-range-period'))
  assert.ok(content.includes('rangeLabel'))
  assert.ok(content.includes('rangeActivityCount'))
  assert.ok(content.includes('rangeWellnessCount'))
  assert.ok(content.includes('etkinlik'))
  assert.ok(content.includes('wellness günü'))
})

test('Dashboard forwards the selected range and period-end fitness values to the report', async () => {
  const content = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  assert.ok(content.includes('filterActivitiesInRange(activitiesData, weeklyRange)'))
  assert.ok(content.includes('filterWellnessInRange(wellnessData, weeklyRange)'))
  assert.ok(content.includes('rangeStart: range.startKey'))
  assert.ok(content.includes('rangeEnd: range.endKey'))
  assert.ok(content.includes('loadSummary: rangeLoadSummary'))
  assert.ok(content.includes('rangeLoadSummary'))
  assert.ok(content.includes('rangeLabel={rangeLabel}'))
  assert.ok(content.includes('rangeActivityCount={rangeActivities.length}'))
  assert.ok(content.includes('rangeWellnessCount={rangeWellness.length}'))
})
