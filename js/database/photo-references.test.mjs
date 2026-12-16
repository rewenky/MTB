import test from 'node:test'
import assert from 'node:assert/strict'
import { clearBuildPhotoReferences, collectBuildPhotoIds, isPhotoReferencedInBuilds } from './photo-references.js'

const fixture = () => [{
  id: 'b1',
  coverPhotoId: 'cover',
  data: { selFrame: { id: 'f1', photoId: 'current' }, selFork: { id: 'f2', photoId: null } },
  history: [
    { version: 1, data: { selFrame: { id: 'f1', photoId: 'old' } } },
    { version: 2, data: { selFork: { id: 'f2', photoId: 'shared' } } }
  ]
}]

test('photo reference lookup includes live data, history snapshots and cover photos', () => {
  const builds = fixture()
  for (const id of ['cover', 'current', 'old', 'shared']) assert.equal(isPhotoReferencedInBuilds(builds, id), true)
  assert.equal(isPhotoReferencedInBuilds(builds, 'missing'), false)
})

test('clearing a photo removes references from live and historical build snapshots', () => {
  const builds = fixture()
  assert.equal(clearBuildPhotoReferences(builds, 'old'), true)
  assert.equal(builds[0].history[0].data.selFrame.photoId, null)
  assert.equal(isPhotoReferencedInBuilds(builds, 'old'), false)
  assert.equal(clearBuildPhotoReferences(builds, 'not-there'), false)
})

test('collect photo ids from a deleted build includes its cover and historical snapshots', () => {
  assert.deepEqual([...collectBuildPhotoIds(fixture()[0])].sort(), ['cover', 'current', 'old', 'shared'])
})


test('clearing a gallery photo also clears a matching cover reference', () => {
  const builds = fixture()
  assert.equal(clearBuildPhotoReferences(builds, 'cover'), true)
  assert.equal(builds[0].coverPhotoId, null)
  assert.equal(isPhotoReferencedInBuilds(builds, 'cover'), false)
})
