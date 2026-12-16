import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8')
const sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8')
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')

test('ZIP export writes a manifest and preserves the photo file extension', () => {
  assert.match(app, /photoFolder\.file\(getPhotoArchiveName\(photo\.key, photo\.blob\), photo\.blob\)/)
  assert.match(app, /format: 'MTB Library full backup'/)
  assert.match(app, /counts: \{ items: data\.items\.length, builds: data\.builds\.length, groupsets: data\.groupsets\.length, photos: photos\.length \}/)
})

test('ZIP import verifies CRC, manifest counts and duplicate photo keys before restore', () => {
  assert.match(app, /JSZip\.loadAsync\(file, \{ checkCRC32: true \}\)/)
  assert.match(app, /validateBackupManifest\(manifest, data, photos\)/)
  assert.match(app, /uniquePhotos\.has\(photo\.key\)/)
  assert.ok(app.indexOf('validateBackupManifest(manifest, data, photos)') < app.indexOf('restorePreviewDialog.showModal()'))
})

test('backup interface warns that browser data needs an external copy', () => {
  assert.match(html, /Храните копию отдельно от устройства/)
})

test('backup audit is exposed in the dialog and precached for offline use', () => {
  assert.match(sw, /const CACHE = ['"]mtb-library-[^'"]+['"]/)
  assert.match(sw, /'\.\/js\/database\/audit\.js'/)
  assert.match(app, /window\.runBackupAudit = async/ )
  assert.match(html, /id=\"runBackupAudit\"/)
  assert.match(html, /id=\"backupAuditResult\"/)
})


test('ZIP restore requires a preflight preview and explicit second confirmation', () => {
  assert.match(app, /createBackupPreview\(/)
  assert.match(app, /restorePreviewDialog\.showModal\(\)/)
  assert.match(app, /confirm\('Последнее подтверждение:/)
  assert.match(html, /id="restorePreviewDialog"/)
  assert.match(html, /id="confirmZipRestore"/)
  assert.match(app, /Текущая база не изменена/)
})
