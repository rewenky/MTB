export function renderBackupReminder(lastBackupValue, now = Date.now()) {
  const lastBackup = Number(lastBackupValue || 0)
  const days = lastBackup > 0 ? Math.floor((now - lastBackup) / 86400000) : null
  if (days !== null && days < 30) return ''
  const message = days === null
    ? 'Полная резервная копия с фотографиями ещё не создавалась.'
    : `Последний ZIP-экспорт был ${days} дн. назад. Рекомендуется сохранить свежую копию.`
  return `<section class="backup-reminder" role="status"><div><strong>💾 Пора обновить резервную копию</strong><p>${message} Данные хранятся в браузере на этом устройстве.</p></div><button type="button" class="btn-primary" data-action="open-export">Создать копию</button></section>`
}
