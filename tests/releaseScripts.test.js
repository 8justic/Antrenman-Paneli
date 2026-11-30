import test from 'node:test'
import assert from 'node:assert/strict'
import { markdownToHtml } from '../scripts/build-guide-pdf.mjs'

test('guide markdown renderer escapes HTML in regular text while formatting markdown', () => {
  const html = markdownToHtml('**bold** and <script>alert("x")</script>')

  assert.match(html, /<strong>bold<\/strong>/)
  assert.doesNotMatch(html, /<script>/)
  assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/)
})
