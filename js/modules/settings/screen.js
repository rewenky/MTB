// Settings screen: isolated rendering and local preference controls.
export function renderSettingsPage({ main, QUICK_ACTIONS, HOME_CARDS, getQuickActions, getMobileHomeCards, onOpenExport, documentRef = document, storage = localStorage }) {
      const blur = Math.min(34, Math.max(10, Number(storage.getItem('mtb_glass_blur')) || 24))
      const glow = Math.min(70, Math.max(10, Number(storage.getItem('mtb_glass_glow')) || 38))
      const quick = getQuickActions()
      const labels = Object.entries(QUICK_ACTIONS).map(([key, item]) => `<option value="${key}">${item.title}</option>`).join('')
      const mobileCards = getMobileHomeCards()
      main.innerHTML = `
        <div class="settings-page">
          <section class="settings-hero glass-surface"><div class="dash-eyebrow">Персонализация</div><h2>Настройки приложения</h2><p>Настрой внешний вид и быстрый доступ. Адаптация интерфейса к размеру окна выполняется локально — модель устройства не определяется и не сохраняется.</p></section>
          <section class="settings-panel glass-surface"><div class="settings-panel-head"><div><h3>Liquid Glass</h3><p>Сила размытия и серебристых отражений стеклянных поверхностей.</p></div><span class="settings-icon">✧</span></div>
            <label class="range-setting"><span>Размытие фона <output id="glassBlurValue">${blur}px</output></span><input id="glassBlurRange" type="range" min="10" max="34" step="1" value="${blur}"></label>
            <label class="range-setting"><span>Серебристое свечение <output id="glassGlowValue">${glow}%</output></span><input id="glassGlowRange" type="range" min="10" max="70" step="2" value="${glow}"></label>
          </section>
          <section class="settings-panel glass-surface"><div class="settings-panel-head"><div><h3>Быстрые действия</h3><p>Выбери три команды для верхней полосы на главной.</p></div><span class="settings-icon">⌘</span></div>
            ${[0,1,2].map((n) => `<label>Действие ${n+1}<select class="quick-action-select" data-quick-index="${n}">${labels}</select></label>`).join('')}
            <div class="form-actions"><button class="btn-primary" id="saveQuickActions">Сохранить быстрые действия</button></div>
            <p class="settings-note" id="quickActionStatus" aria-live="polite"></p>
          </section>
          <section class="settings-panel glass-surface"><div class="settings-panel-head"><div><h3>Карточки главной на телефоне</h3><p>Можно включить до шести карточек. На компьютере набор карточек остаётся фиксированным.</p></div><span class="settings-icon">▦</span></div>
            <div class="mobile-card-options">${HOME_CARDS.map(card => `<label class="setting-check"><input type="checkbox" value="${card.id}" class="mobile-home-card-check" ${mobileCards.includes(card.id) ? 'checked' : ''}><span>${card.title}</span></label>`).join('')}</div>
            <p class="settings-note" id="mobileCardStatus" aria-live="polite">Выбрано ${mobileCards.length} из 6. Можно выбрать до шести.</p>
          </section>
          <section class="settings-panel glass-surface"><div class="settings-panel-head"><div><h3>Данные и резервные копии</h3><p>Экспортируй ZIP с фотографиями или JSON с характеристиками.</p></div><span class="settings-icon">⇅</span></div><button class="btn-edit" type="button" id="openSettingsExport">Открыть экспорт / импорт</button></section>
        </div>`
      documentRef.getElementById('openSettingsExport').addEventListener('click', onOpenExport)
      const blurInput = documentRef.getElementById('glassBlurRange')
      const glowInput = documentRef.getElementById('glassGlowRange')
      const applyGlass = () => {
        documentRef.documentElement.style.setProperty('--glass-blur', `${blurInput.value}px`)
        documentRef.documentElement.style.setProperty('--glass-glow', String(Number(glowInput.value) / 100))
        documentRef.getElementById('glassBlurValue').textContent = `${blurInput.value}px`
        documentRef.getElementById('glassGlowValue').textContent = `${glowInput.value}%`
        storage.setItem('mtb_glass_blur', blurInput.value)
        storage.setItem('mtb_glass_glow', glowInput.value)
      }
      blurInput.addEventListener('input', applyGlass)
      glowInput.addEventListener('input', applyGlass)
      documentRef.querySelectorAll('.quick-action-select').forEach((select, index) => select.value = quick[index])
      documentRef.getElementById('saveQuickActions').addEventListener('click', () => {
        const chosen = [...documentRef.querySelectorAll('.quick-action-select')].map(select => select.value)
        if (new Set(chosen).size !== 3) {
          documentRef.getElementById('quickActionStatus').textContent = 'Выбери три разных действия.'
          return
        }
        storage.setItem('mtb_quick_actions', JSON.stringify(chosen))
        documentRef.getElementById('quickActionStatus').textContent = 'Быстрые действия сохранены.'
      })
      documentRef.querySelectorAll('.mobile-home-card-check').forEach(check => check.addEventListener('change', () => {
        const selected = [...documentRef.querySelectorAll('.mobile-home-card-check:checked')].map(item => item.value)
        if (selected.length > 6) { check.checked = false; return }
        storage.setItem('mtb_mobile_home_cards', JSON.stringify(selected))
        documentRef.getElementById('mobileCardStatus').textContent = `Выбрано ${selected.length} из 6. Сохранено.`
      }))
    }

