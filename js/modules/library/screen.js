// Library screen rendering. Receives existing app services to preserve behavior.
export function renderLibraryScreen({ appState, subTabsEl, groupParts, typeNames, renderLibraryList, render }) {
  if (!appState.libraryCategory) return false

  if (appState.libraryCategory === 'groupset') {
    subTabsEl.style.display = 'flex'
    subTabsEl.innerHTML = groupParts.map(part =>
      `<button class="sub-tab ${appState.currentLibrarySubTab === part ? 'active' : ''}" data-sub="${part}">${typeNames[part]}</button>`
    ).join('')
    subTabsEl.querySelectorAll('.sub-tab').forEach(button => {
      button.onclick = () => {
        appState.currentLibrarySubTab = button.dataset.sub
        render()
      }
    })
  } else {
    subTabsEl.style.display = 'none'
  }

  renderLibraryList()
  return true
}
