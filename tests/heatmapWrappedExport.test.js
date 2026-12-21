import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

// Isi haritasindaki haftalik/aylik/yillik wrapped gorusleri PNG olarak
// disa aktarilir. Bu testler disa aktarma fonksiyonlarinin gercekten render
// edilen markup'i hedefledigini ve html2canvas'in tarayici globalinden degil
// modul importundan geldigini dogrular.

const readHeatmap = () =>
  fs.readFile(path.resolve('src/components/ActivityHeatmap.jsx'), 'utf8')

test('heatmap PNG export imports html2canvas instead of relying on a browser global', async () => {
  const content = await readHeatmap()
  assert.ok(
    /^import html2canvas from ['"]html2canvas['"];?\s*$/m.test(content),
    'ActivityHeatmap.jsx must import html2canvas (a bare global throws ReferenceError)'
  )
})

test('every wrapped PNG export selector resolves to rendered markup', async () => {
  const content = await readHeatmap()
  const lines = content.split('\n')
  const selectors = [
    ...content.matchAll(/'(\.heatmap-[A-Za-z0-9_-]+(?:\[data-view="[a-z]+"\])?)'/g),
  ].map((m) => m[1])

  // Uc wrapped gorus de disa aktarilabilir olmali
  assert.ok(selectors.some((s) => s.includes('data-view="weekly"')), 'weekly view is not exportable')
  assert.ok(
    selectors.some((s) => s.includes('data-view="monthly"')),
    'monthly view is not exportable'
  )
  assert.ok(selectors.some((s) => s === '.heatmap-year-view'), 'yearly view is not exportable')

  for (const selector of selectors) {
    const className = /^\.([A-Za-z0-9_-]+)/.exec(selector)[1]
    assert.ok(
      content.includes(`className="${className}"`),
      `export selector ${selector} targets .${className}, which no element renders`
    )

    const view = /\[data-view="([a-z]+)"\]/.exec(selector)
    if (view) {
      // Secicinin kendi metni sayilmaz: niteligi bir JSX etiketi tasimali.
      const rendered = lines.some(
        (line) => !line.includes('querySelector') && line.includes(`data-view="${view[1]}"`)
      )
      assert.ok(rendered, `export selector ${selector} needs an element carrying data-view="${view[1]}"`)
    }
  }
})

test('wrapped views are keyed to selectedMonth so changing month rebuilds the screen', async () => {
  const content = await readHeatmap()
  const keyedRoots = [
    'className="heatmap-year-view" key={selectedMonth}',
    'className="heatmap-wrap-overlay" data-view="weekly" key={selectedMonth}',
    'className="heatmap-wrap-overlay" data-view="monthly" key={selectedMonth}',
  ]

  for (const root of keyedRoots) {
    assert.ok(content.includes(root), `wrapped view root is not keyed to selectedMonth: ${root}`)
  }
})
