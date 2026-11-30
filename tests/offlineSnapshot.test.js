import assert from 'node:assert/strict'
import test from 'node:test'
import { createShareableDashboardHtml } from '../src/utils/offlineSnapshot.js'

test('creates a personal-data-free standalone HTML app that requests its own API credentials', () => {
  const html = createShareableDashboardHtml({
    appScript: 'const authScheme = "API_KEY"; document.querySelector("#root")',
    appStylesheet: '#root{min-height:100vh}',
  })

  assert.match(html, /name="viewport"/)
  assert.match(html, /window\.__SHAREABLE_DASHBOARD__=true/)
  assert.match(html, /document\.querySelector\("#root"\)/)
  assert.match(html, /API_KEY/)
  assert.match(html, /API_KEY/)
  assert.doesNotMatch(html, /Test Athlete|i999999|offline-dashboard-data/)
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=/i)
})

test('escapes script-closing text in the inlined application bundle', () => {
  const html = createShareableDashboardHtml({
    appScript: 'const example = "</script><p>not markup</p>"',
    appStylesheet: '#root{}',
  })

  assert.match(html, /const example = "<\\\/script>/)
  assert.doesNotMatch(html, /const example = "<\/script>/)
})
