import { evaluateCompatibility } from '../../compatibility/engine.js'
import { summarizeCompatibility } from '../../compatibility/summary.js'
import { getBuildDependencyGraph, getBuildDependencyStatus } from '../../builder/dependencies.js'
import { getBuildCompleteness } from '../../builder/completeness.js'
import { explainCompatibilityCheck } from '../../diagnostics/explain.js'

const ICONS = { ok: '✅', warn: '⚠️', fail: '❌', unknown: '❓', info: '❗' }
const CLASSES = { ok: 'ok', warn: 'warn', fail: 'bad', unknown: 'unknown', info: 'unknown' }

export function renderCompatibilityView({ documentRef = document, parts, getEffectiveEcosystem, escapeHtml }) {
  const checks = evaluateCompatibility(parts, getEffectiveEcosystem)
  const summary = summarizeCompatibility(checks)
  const summaryEl = documentRef.getElementById('compatSummary')
  const resultEl = documentRef.getElementById('compatResult')
  const dependenciesEl = documentRef.getElementById('compatDependencies')
  const relationsEl = documentRef.getElementById('compatRelations')

  if (summaryEl) summaryEl.innerHTML = `<div class="summary-banner ${summary.bannerClass}">${summary.bannerText}</div>`
  if (resultEl) {
    resultEl.innerHTML = summary.visibleChecks.map(check => {
      const explanation = explainCompatibilityCheck(check)
      const detail = `<div class="meta" style="color: ${check.status === 'fail' ? 'var(--bad)' : 'inherit'}">${escapeHtml(check.detail)}</div>`
      const guidance = `<details class="compat-explanation"><summary>Почему такой результат?</summary><div class="compat-explanation-body"><div><strong>${escapeHtml(explanation.title)}</strong></div><div>${escapeHtml(explanation.reason)}</div><div class="meta"><strong>Что делать:</strong> ${escapeHtml(explanation.nextStep)}</div></div></details>`
      return `<div class="compat-row compat-diagnostic-row" style="${check.status === 'info' ? 'opacity: 0.8; border-bottom: 1px dashed var(--border);' : ''}"><span class="status-icon ${CLASSES[check.status] || 'unknown'}">${ICONS[check.status] || '❔'}</span><div class="compat-diagnostic-content"><div>${escapeHtml(check.label)}</div>${detail}${guidance}</div></div>`
    }).join('')
  }
  const dependencies = getBuildDependencyStatus(parts)
  const dependencyGraph = getBuildDependencyGraph(parts)
  const completeness = getBuildCompleteness(parts)
  if (dependenciesEl) {
    const missingMarkup = completeness.missing.length
      ? `<div class="completeness-list"><strong>Не выбрано:</strong><ul>${completeness.missing.map(slot => `<li>${escapeHtml(slot.label)}</li>`).join('')}</ul></div>`
      : `<div class="completeness-note is-complete">Все обязательные позиции выбраны.</div>`
    const dataMarkup = completeness.dataGaps.length
      ? `<div class="completeness-list completeness-data-gaps"><strong>Нужно уточнить характеристики:</strong><ul>${completeness.dataGaps.map(gap => `<li>${escapeHtml(gap.label)} — ${escapeHtml(gap.fieldLabel)}</li>`).join('')}</ul></div>`
      : `<div class="completeness-note">Ключевые технические поля заполнены.</div>`
    const stateLabel = completeness.ready ? 'Комплектность подтверждена' : completeness.missing.length ? 'Сборка не завершена' : 'Не хватает технических данных'
    const groupMarkup = completeness.groups.map(group => `<div class="compat-row"><span class="status-icon ${group.complete ? 'ok' : 'unknown'}">${group.complete ? '✓' : '＋'}</span><div><div>${escapeHtml(group.label)} · ${group.selected}/${group.total}</div><div class="meta">${group.complete ? 'Все позиции узла выбраны' : `Не выбрано: ${group.missing.map(escapeHtml).join(', ')}`}</div></div></div>`).join('')
    dependenciesEl.innerHTML = `<section class="compat-group build-completeness"><div class="compat-group-title">🧩 Комплектность сборки <span class="meta">· отдельно от совместимости</span></div><div class="completeness-overview"><div class="completeness-score"><strong>${completeness.percent}%</strong><span>${completeness.selected} из ${completeness.total} обязательных позиций</span></div><div class="completeness-progress" role="progressbar" aria-label="Комплектность сборки" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${completeness.percent}"><i style="width:${completeness.percent}%"></i></div><div class="completeness-state">${stateLabel}</div></div>${missingMarkup}${dataMarkup}<details class="completeness-groups"><summary>Состав по узлам</summary>${groupMarkup}</details></section>`
  }
  if (relationsEl) {
    relationsEl.innerHTML = dependencyGraph.active.length ? `<section class="compat-group compat-relations-group"><div class="compat-group-title">🔗 Связи выбранных компонентов</div><div class="compat-relations-note">Информационная карта зависимостей — не результат проверки совместимости.</div>${dependencyGraph.active.map(relation => `<div class="compat-row compat-relation-row"><span class="compat-relation-symbol">↔</span><div><div>${escapeHtml(relation.aLabel)} ↔ ${escapeHtml(relation.bLabel)}</div><div class="meta">${relation.selected ? 'Оба компонента выбраны. Результат проверки смотри выше.' : `Выбрано: ${escapeHtml(relation.selectedLabel)} · не выбрано: ${escapeHtml(relation.missingLabel)}`}</div><div class="meta">${escapeHtml(relation.reason)}</div></div></div>`).join('')}</section>` : ''
  }
  return { checks, summary, dependencies, dependencyGraph, completeness }
}
