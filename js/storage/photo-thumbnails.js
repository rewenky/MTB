// Lazy, deduplicated loading for component-card photos.
// A thumbnail is read from IndexedDB only shortly before it enters the viewport.
const pendingReads = new Map()

function observeImages(images, loadImage, rootMargin) {
  if (typeof IntersectionObserver !== 'function') {
    images.forEach(img => loadImage(img))
    return
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      observer.unobserve(entry.target)
      loadImage(entry.target)
    }
  }, { rootMargin })
  images.forEach(img => observer.observe(img))
}

export function loadPhotoThumbnails(root, { getBlob, setImage, rootMargin = '240px 0px' } = {}) {
  if (!root?.querySelectorAll || typeof getBlob !== 'function' || typeof setImage !== 'function') return
  const images = [...root.querySelectorAll('img[data-photoid]')]
    .filter(img => !img.dataset.photoLoaded && !img.dataset.photoLoading)
  const loadImage = async img => {
    if (!img.isConnected || img.dataset.photoLoaded || img.dataset.photoLoading) return
    const id = img.dataset.photoid
    if (!id) return
    img.dataset.photoLoading = 'true'
    try {
      let request = pendingReads.get(id)
      if (!request) {
        request = Promise.resolve(getBlob(`photo_${id}`))
        pendingReads.set(id, request)
      }
      const blob = await request
      if (img.isConnected && blob) {
        setImage(img, blob)
        img.dataset.photoLoaded = 'true'
      }
    } catch (error) {
      img.dataset.photoError = 'true'
    } finally {
      delete img.dataset.photoLoading
      // Let simultaneous cards share one read, but don't retain Blobs indefinitely.
      if (pendingReads.get(id)) pendingReads.delete(id)
    }
  }
  observeImages(images, loadImage, rootMargin)
}
