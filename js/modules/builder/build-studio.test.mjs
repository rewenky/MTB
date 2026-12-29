import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { renderBuildsView } from './projects-view.js'

test('Build Studio renders garage overview metrics and project actions', () => {
 const builds = [{ id:'a', name:'Trail 29', date:100, coverPhotoId:'cover-a', parts:{ frame:'f', fork:'v' } }, { id:'b', name:'Hardtail', date:50, parts:{ frame:'f' } }]
 const summary = build => ({ componentCount:Object.values(build.parts).filter(Boolean).length, weightGrams:12000, priceRub:45000, weightMissing:0, priceMissing:0, compatibility:{fail:0,warn:0,unknown:0} })
 const html = renderBuildsView(builds, summary, () => ({}))
 assert.match(html,/MTB LIBRARY \/ BUILD STUDIO/)
 assert.match(html,/Твоя MTB-мастерская/)
 assert.match(html,/2<\/strong>/)
 assert.match(html,/3<\/strong>/)
 assert.match(html,/1\/2<\/strong>/)
 assert.match(html,/data-action="start-new-build"/)
 assert.match(html,/data-action="open-build"/)
})
