import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
if (!globalThis.crypto) globalThis.crypto = webcrypto
import { readFile } from 'node:fs/promises'
import { createBuildCoverController } from './build-covers.js'

const app = await readFile(new URL('../../app.js', import.meta.url), 'utf8')
const dashboard = await readFile(new URL('../home/dashboard-redesign.js', import.meta.url), 'utf8')
const projects = await readFile(new URL('./projects-view.js', import.meta.url), 'utf8')
const covers = await readFile(new URL('./build-covers.js', import.meta.url), 'utf8')
const audit = await readFile(new URL('../../database/audit.js', import.meta.url), 'utf8')
const backup = await readFile(new URL('../../database/backup.js', import.meta.url), 'utf8')

function harness({ saveFails = false, deleteFails = false } = {}) {
  const builds = [{ id: 'b1', coverPhotoId: 'old', updatedAt: 10 }]
  const photos = new Map([['photo_old', new Blob(['old'], { type: 'image/jpeg' })]])
  const alerts = []
  const opened = []
  const deleted = []
  const logs = { warn() {} }
  let nextId = 0
  const controller = createBuildCoverController({
    getBuilds: () => builds,
    async saveBuilds() { if (saveFails) throw new Error('storage failed') },
    async get(key) { return photos.get(key) },
    async set(key, blob) { photos.set(key, blob) },
    async del(key) { if (deleteFails) throw new Error('delete failed'); photos.delete(key); deleted.push(key) },
    async compressImage() { return new Blob(['new'], { type: 'image/jpeg' }) },
    openBuildDetails(id) { opened.push(id) },
    alertRef(message) { alerts.push(message) },
    logRef: logs
  })
  // Stable unique id for deterministic storage assertions.
  const originalRandomUUID = crypto.randomUUID
  crypto.randomUUID = () => `new-${++nextId}`
  return { builds, photos, alerts, opened, deleted, controller, restoreUUID() { crypto.randomUUID = originalRandomUUID } }
}

test('build cover saves a compressed image and only then removes the previous cover', async () => {
  const h = harness()
  try {
    await h.controller.save('b1', { type: 'image/jpeg' })
    assert.equal(h.builds[0].coverPhotoId, 'new-1')
    assert.equal(h.photos.has('photo_new-1'), true)
    assert.equal(h.photos.has('photo_old'), false)
    assert.deepEqual(h.opened, ['b1'])
  } finally { h.restoreUUID() }
})

test('failed cover save restores in-memory state and removes the temporary photo', async () => {
  const h = harness({ saveFails: true })
  try {
    await h.controller.save('b1', { type: 'image/jpeg' })
    assert.equal(h.builds[0].coverPhotoId, 'old')
    assert.equal(h.builds[0].updatedAt, 10)
    assert.equal(h.photos.has('photo_new-1'), false)
    assert.equal(h.photos.has('photo_old'), true)
    assert.equal(h.opened.length, 0)
    assert.match(h.alerts[0], /Не удалось сохранить обложку/)
  } finally { h.restoreUUID() }
})

test('failed cover removal restores the previous cover reference', async () => {
  const h = harness({ saveFails: true })
  await h.controller.remove('b1')
  assert.equal(h.builds[0].coverPhotoId, 'old')
  assert.equal(h.builds[0].updatedAt, 10)
  assert.equal(h.photos.has('photo_old'), true)
  assert.equal(h.opened.length, 0)
  assert.match(h.alerts[0], /Не удалось убрать обложку/)
})

test('failed old-photo cleanup does not report a successful cover save as failed', async () => {
  const h = harness({ deleteFails: true })
  try {
    await h.controller.save('b1', { type: 'image/jpeg' })
    assert.equal(h.builds[0].coverPhotoId, 'new-1')
    assert.equal(h.photos.has('photo_new-1'), true)
    assert.equal(h.alerts.length, 0)
    assert.deepEqual(h.opened, ['b1'])
  } finally { h.restoreUUID() }
})

test('dashboard and project cards render a real cover image or a non-emoji graphic placeholder', () => {
  assert.match(dashboard, /data-cover-photo="\$\{esc\(latestBuild\.coverPhotoId\)\}"/)
  assert.match(projects, /data-cover-photo="\$\{esc\(build\.coverPhotoId\)\}"/)
  assert.match(app, /hydrateBuildCoverImages\(main, get, setBlobImage\)/)
  assert.match(dashboard, /build-cover-placeholder[^>]*>\s*<strong>MTB<\/strong>/)
  assert.doesNotMatch(dashboard, /build-cover-placeholder[^>]*>🚲/)
})

test('cover references are validated and integrity audit includes current and historical snapshots', () => {
  assert.match(backup, /Некорректный id обложки сборки/)
  assert.match(audit, /build\.coverPhotoId/)
  assert.match(audit, /build\.history/)
  assert.match(audit, /история сборки/)
})
