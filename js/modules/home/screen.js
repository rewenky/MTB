// Dashboard, workspace overview, and help screen dispatch.
export function renderHomeScreen({ appState, subTabsEl, renderDashboard, renderWorkspaceCategories, renderHelpPage }) {
  if (appState.libraryCategory) return false
  const renderers = {
    dashboard: renderDashboard,
    components: renderWorkspaceCategories,
    help: renderHelpPage
  }
  const renderer = renderers[appState.currentTab]
  if (!renderer) return false
  subTabsEl.style.display = 'none'
  renderer()
  return true
}
