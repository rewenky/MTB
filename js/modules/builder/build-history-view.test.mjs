import test from 'node:test'
import assert from 'node:assert/strict'
import { renderBuildHistory, renderBuildHistoryComparison } from './build-history-view.js'
import { createBuildVersion, initializeBuildHistory, appendBuildHistory, compareBuildVersions } from '../../builder/build-history.js'

const summarize = build => {
  const parts = Object.values(build.data || {})
  return { componentCount: parts.length, weightGrams: parts.reduce((sum, item) => sum + Number(item.weight || 0), 0) || null, priceRub: parts.reduce((sum, item) => sum + Number(item.price || 0), 0) || null }
}

test('history view renders chronological versions and escapes user-controlled content', () => {
  const build = { id:'b1', name:'<script>alert(1)</script>', data:{}, history: initializeBuildHistory({ name:'<script>alert(1)</script>', notes:'<img>', data:{} }, 10) }
  const html = renderBuildHistory(build, summarize, () => null)
  assert.match(html, /История сборки/)
  assert.match(html, /&lt;img&gt;/)
  assert.doesNotMatch(html, /<img>/)
  assert.match(html, /Исходная версия/)
})

test('history comparison view shows component changes and metric deltas', () => {
  const before = createBuildVersion({ data:{ selFrame:{ id:'f1', type:'frame', brand:'A', model:'Old', weight:1500, price:1000 } } }, 1, 10)
  const after = createBuildVersion({ data:{ selFrame:{ id:'f2', type:'frame', brand:'A', model:'New', weight:1400, price:1200 } } }, 2, 20)
  const html = renderBuildHistoryComparison(before, after, compareBuildVersions, summarize, () => null)
  assert.match(html, /версия 1 → 2/)
  assert.match(html, /Заменён/)
  assert.match(html, /-100 г/)
  assert.match(html, /\+200 ₽/)
})


test('modified component comparison prints before and after values for changed fields', () => {
  const before = createBuildVersion({ data:{ selFrame:{ id:'f1', type:'frame', model:'Same', weight:1500 } } }, 1, 10)
  const after = createBuildVersion({ data:{ selFrame:{ id:'f1', type:'frame', model:'Same', weight:1400 } } }, 2, 20)
  const html = renderBuildHistoryComparison(before, after, compareBuildVersions, summarize, () => null)
  assert.match(html, /Вес: 1500 → 1400/)
})
