// Photo archive screen and its temporary object-URL lifecycle.
export function createPhotoGalleryController({
  documentRef, windowRef, main, getKeys, getBlob, getItems, getCurrentTab,
  typeNames, groupsetParts, updatePageChrome, escapeHtml,
  onDeletePhoto, onAnimationPending, runPendingAnimation
}) {
  let filterType = 'all'
  let galleryUrls = []
  let renderToken = 0

  function release() {
    renderToken += 1
    documentRef.querySelectorAll('dialog.photo-fullview').forEach(dialog => {
      if (dialog.open) dialog.close()
      dialog.remove()
    })
    galleryUrls.forEach(url => windowRef.URL.revokeObjectURL(url))
    galleryUrls = []
  }

  async function render(options = {}) {
    const preservePosition = options.preservePosition || null
    const token = ++renderToken
    updatePageChrome()
    galleryUrls.forEach(url => windowRef.URL.revokeObjectURL(url))
    galleryUrls = []
    const allKeys = await getKeys()
    const photoKeys = allKeys.filter(key => typeof key === 'string' && key.startsWith('photo_'))
    const allPhotos = await Promise.all(photoKeys.map(async key => {
      const blob = await getBlob(key)
      const id = key.slice(6)
      const item = getItems().find(entry => entry && entry.photoId === id && entry.isSaved)
      if (!item || !blob) return null
      return { id, blob, itemType:item.type, typeLabel:typeNames[item.type] || item.type, itemName:`${item.brand || ''} ${item.model || ''}`.trim() || 'Без названия' }
    }))
    if (token !== renderToken || getCurrentTab() !== 'photos') return

    const photos = allPhotos.filter(Boolean)
    const filterGroups = [
      ['all','Все фото'], ['frame','Рама'], ['suspension','Подвеска'], ['groupset','Групсет'], ['brakes','Тормоза'], ['wheels','Колёса'], ['cockpit','Кокпит']
    ]
    const matches = photo => {
      if (filterType === 'all') return true
      if (filterType === 'suspension') return ['fork','rearShock'].includes(photo.itemType)
      if (filterType === 'groupset') return groupsetParts.includes(photo.itemType)
      if (filterType === 'brakes') return ['frontBrake','rearBrake','rotor'].includes(photo.itemType)
      if (filterType === 'wheels') return ['hub','rim','tire'].includes(photo.itemType)
      if (filterType === 'cockpit') return ['handlebar','stem','grips','headset'].includes(photo.itemType)
      return photo.itemType === filterType
    }
    const filtered = photos.filter(matches)
    main.innerHTML = `
      <section class="photo-gallery-page">
        <header class="photo-gallery-hero glass-surface"><div><div class="builder-section-kicker">MTB LIBRARY / VISUAL ARCHIVE</div><h2>Фотоархив</h2><p>Фотографии сохранённых компонентов в одном месте. Нажми на карточку, чтобы открыть изображение крупно.</p></div><div class="photo-gallery-count"><strong>${photos.length}</strong><span>фото</span></div></header>
        <div class="photo-gallery-toolbar"><div class="photo-filter" role="group" aria-label="Фильтр фотографий">${filterGroups.map(([key,label]) => `<button type="button" class="photo-filter-btn ${filterType === key ? 'active' : ''}" aria-pressed="${filterType === key}" data-action="photo-filter" data-filter="${key}">${label}</button>`).join('')}</div><span class="photo-gallery-results">${filtered.length} из ${photos.length}</span></div>
        <div id="photoGridContainer" class="photo-grid photo-gallery-grid">${filtered.length ? '' : `<div class="photo-gallery-empty glass-surface"><span>▧</span><h3>${photos.length ? 'В этой категории пока нет фото' : 'Фотоархив пока пуст'}</h3><p>${photos.length ? 'Выбери другую категорию или посмотри все фотографии.' : 'Добавь фотографию в карточку компонента — она появится здесь автоматически.'}</p></div>`}</div>
      </section>`
    const grid = documentRef.getElementById('photoGridContainer')
    filtered.forEach(photo => {
      const url = windowRef.URL.createObjectURL(photo.blob)
      galleryUrls.push(url)
      const card = documentRef.createElement('article')
      card.className = 'photo-card photo-gallery-card'
      card.tabIndex = 0
      card.setAttribute('role','button')
      const img = documentRef.createElement('img')
      img.src = url
      img.className = 'photo-grid-item'
      img.alt = `${photo.itemName} — ${photo.typeLabel}`
      const caption = documentRef.createElement('span')
      caption.className = 'photo-caption'
      caption.innerHTML = `<span class="photo-caption-brand">${escapeHtml(photo.itemName)}</span><span class="photo-caption-type">${escapeHtml(photo.typeLabel)}</span><button type="button" class="photo-gallery-delete btn-danger">Удалить фото</button>`
      caption.querySelector('.photo-gallery-delete').addEventListener('click', event => {
        event.stopPropagation()
        onDeletePhoto(photo.id)
      })
      card.append(img, caption)
      const openViewer = () => {
        const dialog = documentRef.createElement('dialog')
        dialog.className = 'photo-fullview photo-viewer'
        const close = documentRef.createElement('button')
        close.type = 'button'
        close.className = 'photo-viewer-close'
        close.textContent = '×'
        close.setAttribute('aria-label','Закрыть фото')
        const large = documentRef.createElement('img')
        large.src = url
        large.alt = img.alt
        const info = documentRef.createElement('div')
        info.className = 'photo-viewer-info'
        info.innerHTML = `<strong>${escapeHtml(photo.itemName)}</strong><span>${escapeHtml(photo.typeLabel)}</span>`
        close.addEventListener('click', () => dialog.close())
        dialog.append(close, large, info)
        dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close() })
        dialog.addEventListener('close', () => dialog.remove(), { once:true })
        documentRef.body.appendChild(dialog)
        dialog.showModal()
      }
      card.addEventListener('click', openViewer)
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          openViewer()
        }
      })
      grid.appendChild(card)
    })

    if (preservePosition && token === renderToken) {
      const filterStrip = main.querySelector('.photo-filter')
      if (filterStrip) filterStrip.scrollLeft = preservePosition.filterScrollLeft || 0
      const root = documentRef.documentElement
      const previousScrollBehavior = root.style.scrollBehavior
      root.style.scrollBehavior = 'auto'
      const newFilterTop = filterStrip ? filterStrip.getBoundingClientRect().top : preservePosition.filterTop
      const topDelta = newFilterTop - preservePosition.filterTop
      windowRef.scrollTo(preservePosition.windowX || 0, (preservePosition.windowY || 0) + topDelta)
      windowRef.requestAnimationFrame(() => { root.style.scrollBehavior = previousScrollBehavior })
    }
    if (onAnimationPending()) runPendingAnimation()
  }

  function setFilter(type) {
    const filterStrip = main.querySelector('.photo-filter')
    const position = {
      windowX: windowRef.scrollX,
      windowY: windowRef.scrollY,
      filterTop: filterStrip ? filterStrip.getBoundingClientRect().top : 0,
      filterScrollLeft: filterStrip ? filterStrip.scrollLeft : 0
    }
    filterType = type
    return render({ preservePosition: position })
  }

  return { render, release, setFilter }
}
