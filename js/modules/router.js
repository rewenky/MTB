import { renderLibraryScreen } from './library/screen.js'
import { renderHomeScreen } from './home/screen.js'
import { renderBuilderScreen } from './builder/screen.js'

// Routes the current app state to an existing screen renderer.
export function renderCurrentScreen(context) {
  if (renderLibraryScreen(context)) return 'library'
  if (renderHomeScreen(context)) return 'home'
  if (renderBuilderScreen(context)) return 'builder'

  context.subTabsEl.style.display = 'none'
  context.renderListInto(context.main, context.appState.currentTab)
  return 'catalog'
}
