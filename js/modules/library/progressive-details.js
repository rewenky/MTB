// Keep catalog cards scannable while preserving every saved specification.
export function renderProgressiveDetails(rows = [], { previewCount = 3, label = 'характеристики' } = {}) {
  const safeRows = Array.isArray(rows) ? rows.filter(row => typeof row === 'string' && row.trim()) : []
  if (!safeRows.length) return '<p class="builder-part-no-specs">Характеристики пока не заполнены</p>'
  const preview = safeRows.slice(0, previewCount).join('')
  const rest = safeRows.slice(previewCount)
  if (!rest.length) return `<div class="builder-part-specs">${preview}</div>`
  return `<div class="builder-part-specs builder-part-specs-preview">${preview}</div><details class="builder-part-more"><summary>Все ${label} · ${safeRows.length} <span>＋</span></summary><div class="builder-part-specs builder-part-specs-extra">${rest.join('')}</div></details>`
}
