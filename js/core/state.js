// Central UI state for navigation and screen selection.
export function createAppState(initial = {}) {
  return {
    currentTab: initial.currentTab ?? 'dashboard',
    currentSubTab: initial.currentSubTab ?? 'crankset',
    libraryCategory: initial.libraryCategory ?? null,
    currentLibrarySubTab: initial.currentLibrarySubTab ?? 'crankset'
  }
}
