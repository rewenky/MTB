// Component workspace and compatibility screen dispatch.
export function renderBuilderScreen({ appState, subTabsEl, main, fields, groupParts, wheelParts, cockpitParts, renderSubTabs, renderGroupsetTab, renderListInto, renderCompat, renderWorkspaceCategory }) {
  if (appState.libraryCategory) return false

  if (appState.currentTab === 'groupset') {
    subTabsEl.style.display = 'flex'
    renderSubTabs(groupParts)
    renderGroupsetTab()
  } else if (appState.currentTab === 'wheels') {
    subTabsEl.style.display = 'flex'
    renderSubTabs(wheelParts)
    renderListInto(main, appState.currentSubTab)
  } else if (appState.currentTab === 'cockpit') {
    subTabsEl.style.display = 'flex'
    renderSubTabs(cockpitParts)
    renderListInto(main, appState.currentSubTab)
  } else if (appState.currentTab === 'compat') {
    subTabsEl.style.display = 'none'
    renderCompat()
  } else if (fields[appState.currentTab]) {
    subTabsEl.style.display = 'none'
    renderWorkspaceCategory(appState.currentTab)
  } else {
    return false
  }
  return true
}
