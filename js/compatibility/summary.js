// Преобразует отдельные проверки в стабильную сводку для интерфейса.
const PRIORITY = { fail: 0, warn: 1, unknown: 2, info: 3, ok: 4 }

export function summarizeCompatibility(checks = []) {
  const safeChecks = Array.isArray(checks) ? checks : []
  const realChecks = safeChecks.filter(check => check.status !== 'info')
  const infos = safeChecks.filter(check => check.status === 'info')
  const counts = {
    fail: realChecks.filter(check => check.status === 'fail').length,
    warn: realChecks.filter(check => check.status === 'warn').length,
    unknown: realChecks.filter(check => check.status === 'unknown').length,
    ok: realChecks.filter(check => check.status === 'ok').length,
    info: infos.length
  }

  let state = 'ok'
  let bannerClass = 'banner-ok'
  let bannerText = `✅ Все выполненные проверки пройдены (${realChecks.length}). Это не гарантирует совместимость непроверенных параметров.`

  if (!realChecks.length) {
    state = 'empty'
    bannerClass = 'banner-warn'
    bannerText = 'Выберите детали для проверки'
  } else if (counts.fail) {
    state = 'fail'
    bannerClass = 'banner-fail'
    bannerText = `⚠️ Найдены ошибки: ${counts.fail}`
  } else if (counts.warn) {
    state = 'warn'
    bannerClass = 'banner-warn'
    bannerText = `⚠️ Есть нюансы: ${counts.warn}`
  } else if (counts.unknown) {
    state = 'unknown'
    bannerClass = 'banner-warn'
    bannerText = `❓ Не всё удалось проверить: ${counts.unknown}`
  }

  const visibleChecks = !counts.fail && !counts.warn && !counts.unknown
    ? [...realChecks.filter(check => check.status === 'ok').slice(0, 8), ...infos]
    : [...realChecks, ...infos]

  visibleChecks.sort((a, b) => (PRIORITY[a.status] ?? 99) - (PRIORITY[b.status] ?? 99))
  return { state, bannerClass, bannerText, counts, total: realChecks.length, visibleChecks }
}
