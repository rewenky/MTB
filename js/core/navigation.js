// Navigation actions are kept separate from rendering and persistence.
export function createNavigationController({ state, documentRef, render, renderBuilds, renderPhotoGallery }) {
  function scrollToTop() {
    // Replacing a long screen with a shorter one can leave the browser at the
    // previous scroll offset. Explicitly reset the document after navigation.
    documentRef.defaultView?.scrollTo?.(0, 0)
  }

  function setActiveTab(type) {
    documentRef.querySelectorAll('.tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.type === type)
    })
  }

  function openMenuSection(section) {
    const menu = documentRef.getElementById('menuDialog')
    if (menu?.open) menu.close()

    if (section === 'torque') {
      // A native dialog may autofocus its last/only button near the bottom.
      // Focus the heading without scrolling, then normalize the document scroll.
      scrollToTop()
      const dialog = documentRef.getElementById('torqueDialog')
      dialog.showModal()
      dialog.querySelector?.('[autofocus]')?.focus?.({ preventScroll: true })
      scrollToTop()
    } else if (section === 'export') documentRef.getElementById('exportDialog').showModal()
    else if (section === 'help') {
      state.libraryCategory = null
      state.currentTab = 'help'
      setActiveTab('help')
      render()
      scrollToTop()
    } else if (section === 'builds') {
      state.libraryCategory = null
      state.currentTab = 'builds'
      setActiveTab(null)
      renderBuilds()
      scrollToTop()
    } else if (section === 'library') {
      state.libraryCategory = 'root'
      render()
      scrollToTop()
    } else if (section === 'groupsets') {
      state.libraryCategory = 'groupsets'
      render()
      scrollToTop()
    } else if (section === 'photos') {
      state.libraryCategory = null
      state.currentTab = 'photos'
      setActiveTab(null)
      renderPhotoGallery()
      scrollToTop()
    } else if (section === 'components') {
      state.libraryCategory = null
      state.currentTab = 'components'
      setActiveTab(null)
      render()
      scrollToTop()
    } else if (section === 'builder' || section === 'compat') {
      state.libraryCategory = null
      state.currentTab = 'compat'
      setActiveTab('compat')
      render()
      scrollToTop()
    }
  }

  function selectTab(tab) {
    documentRef.querySelectorAll('#mainTabs .tab').forEach(item => item.classList.remove('active'))
    tab.classList.add('active')
    state.currentTab = tab.dataset.type
    state.libraryCategory = null
    if (state.currentTab === 'groupset') state.currentSubTab = 'crankset'
    if (state.currentTab === 'wheels') state.currentSubTab = 'hub'
    if (state.currentTab === 'cockpit') state.currentSubTab = 'handlebar'
    render()
    scrollToTop()
  }

  return { openMenuSection, selectTab }
}
