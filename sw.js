const CACHE = 'mtb-library-stage4-0-10-pwa'
const FONT_CACHE = 'mtb-library-fonts-v1'
const ASSETS = [
  './',
  './index.html',
  './js/app.js',
  './js/modules/shell/nav.js',
  './js/modules/geometry/calc.js',
  './js/modules/geometry/screen.js',
  './js/modules/geometry/drawing.js',
  './js/modules/service/logic.js',
  './js/modules/service/screen.js',
  './js/storage/photo-thumbnails.js',
  './manifest.json',
  './icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/enduro-bike.webp',
  './vendor/jszip.min.js',
  './css/themes.css',
  './css/base.css',
  './css/components.css',
  './css/layout.css',
  './css/consistency.css',
  './css/design-system.css',
  './css/ui2.css',
  './js/data/catalog.js',
  './js/compatibility/engine.js',
  './js/compatibility/pair-checks.js',
  './js/compatibility/wheel-checks.js',
  './js/compatibility/limit-checks.js',
  './js/compatibility/drivetrain-checks.js',
  './js/compatibility/summary.js',
  './js/diagnostics/explain.js',
  './js/builder/dependencies.js',
  './js/builder/completeness.js',
  './js/builder/dependency-rules.js',
  './js/builder/build-insights.js',
  './js/builder/build-history.js',
  './js/modules/builder/compatibility-view.js',
  './js/modules/home/backup-reminder.js',
  './js/modules/photos/screen.js',
  './js/modules/library/filters.js',
  './js/modules/library/compare.js',
  './js/modules/library/groupsets-view.js',
  './js/modules/library/progressive-details.js',
  './js/modules/builder/projects-view.js',
  './js/modules/builder/build-covers.js',
  './js/modules/builder/build-detail.js',
  './js/modules/builder/build-history-view.js',
  './js/modules/builder/build-history-actions.js',
  './js/database/schema.js',
  './js/database/repository.js',
  './js/database/migrations.js',
  './js/database/backup.js',
  './js/database/backup-preview.js',
  './js/database/photo-references.js',
  './js/database/audit.js',
  './js/database/restore.js',
  './js/storage/idb-keyval.js',
  './js/ui/dialogs.js','./js/core/version.js','./js/core/state.js','./js/core/navigation.js','./js/core/events.js','./js/core/glass-controls.js',
  './js/modules/router.js',
  './js/modules/home/screen.js',
  './js/modules/home/actions.js',
  './js/modules/home/dashboard-redesign.js',
  './js/modules/library/screen.js',
  './js/modules/builder/screen.js',
  './js/modules/tools/screen.js', './js/modules/settings/screen.js', './js/modules/help/screen.js'
]
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)))
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('mtb-library-') && key !== CACHE && key !== FONT_CACHE).map(key => caches.delete(key)))
  ))
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return

  const requestUrl = new URL(request.url)
  if (requestUrl.hostname === 'fonts.googleapis.com' || requestUrl.hostname === 'fonts.gstatic.com') {
    event.respondWith(caches.open(FONT_CACHE).then(async cache => {
      const cached = await cache.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response && (response.ok || response.type === 'opaque')) await cache.put(request, response.clone())
      return response
    }))
    return
  }

  if (requestUrl.origin === self.location.origin) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)))
  }
})
