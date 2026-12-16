import test from 'node:test'
import assert from 'node:assert/strict'
import { loadPhotoThumbnails } from './photo-thumbnails.js'

function makeImage(id) {
  return { dataset: { photoid: id }, isConnected: true }
}

test('photo thumbnails wait until they approach the viewport', () => {
  const images = [makeImage('a')]
  let observerCallback
  const previous = globalThis.IntersectionObserver
  globalThis.IntersectionObserver = class {
    constructor(callback, options) { observerCallback = callback; this.options = options }
    observe() {}
    unobserve() {}
  }
  let reads = 0
  try {
    loadPhotoThumbnails({ querySelectorAll: () => images }, {
      getBlob: async () => { reads++; return { photo: true } },
      setImage: () => {}
    })
    assert.equal(reads, 0)
    observerCallback([{ isIntersecting: true, target: images[0] }])
    return new Promise(resolve => setImmediate(resolve)).then(() => assert.equal(reads, 1))
  } finally {
    if (previous === undefined) delete globalThis.IntersectionObserver
    else globalThis.IntersectionObserver = previous
  }
})

test('duplicate visible thumbnails share the same IndexedDB read', async () => {
  const images = [makeImage('same'), makeImage('same')]
  const previous = globalThis.IntersectionObserver
  globalThis.IntersectionObserver = undefined
  let reads = 0, applied = 0
  try {
    loadPhotoThumbnails({ querySelectorAll: () => images }, {
      getBlob: async () => { reads++; await Promise.resolve(); return { photo: true } },
      setImage: () => { applied++ }
    })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(reads, 1)
    assert.equal(applied, 2)
  } finally {
    if (previous === undefined) delete globalThis.IntersectionObserver
    else globalThis.IntersectionObserver = previous
  }
})
