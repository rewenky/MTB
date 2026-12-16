// Tools landing page: practical starter guidance, fatigue-aware workflow,
// compact calculators and an expandable technical knowledge directory.
export function renderToolsScreen({ main, onOpenTorque, documentRef = document }) {
  main.innerHTML = `
    <div class="tools-page">
      <section class="tools-hero glass-surface">
        <div class="dash-eyebrow">MTB KNOWLEDGE & WORKSHOP</div>
        <h2>Инструменты и знания</h2>
        <p>Начни с базовых правил и спокойного рабочего процесса. Ниже — расчёты и техническая база для более глубокого изучения велосипеда.</p>
      </section>

      <section class="tools-section">
        <div class="tools-section-heading"><div><span class="dash-eyebrow">01 · START HERE</span><h3>Основы и советы</h3><p>Главная страница технической мастерской — короткие правила, к которым полезно возвращаться.</p></div><span class="tools-section-mark">01</span></div>
        <div class="tips-grid">
          <article class="tip-card glass-surface"><span class="tip-icon">🧩</span><h4>Сначала совместимость</h4><p>До покупки или установки проверь стандарты сопряжения: размеры, крепления, оси, ширину, тип привода и требуемые интерфейсы. Одинаковое назначение деталей ещё не означает, что они совместимы.</p></article>
          <article class="tip-card glass-surface"><span class="tip-icon">🔧</span><h4>Работай поэтапно</h4><p>Разделяй сборку на узлы: рама и подвеска, трансмиссия, тормоза, колёса, кокпит. После каждого этапа проверяй результат, а не собирай всё сразу без промежуточного контроля.</p></article>
          <article class="tip-card glass-surface"><span class="tip-icon">📘</span><h4>Мануал важнее общей таблицы</h4><p>Моменты затяжки, смазки, порядок установки и ограничения бери из документации конкретного производителя и модели. Общая справка помогает сориентироваться, но не заменяет руководство.</p></article>
          <article class="tip-card glass-surface"><span class="tip-icon">🧪</span><h4>Контроль после установки</h4><p>Проверь отсутствие люфтов и контактов, работу переключения и тормозов, крепление колёс и свободный ход руля. После первых спокойных поездок повторно осмотри узлы по инструкции производителя.</p></article>
          <article class="tip-card glass-surface"><span class="tip-icon">🧠</span><h4>Учитывай умственную усталость</h4><p>Если внимание рассеивается, ты путаешь крепёж или начинаешь раздражаться из-за мелочей — сделай перерыв. Отложи инструмент, подпиши детали и сфотографируй этап, чтобы спокойно продолжить позже.</p></article>
          <article class="tip-card glass-surface"><span class="tip-icon">🗂</span><h4>Не теряй порядок</h4><p>Храни мелкий крепёж по узлам, записывай изменения и фотографируй исходную сборку. Не затягивай болты «на глаз» и не продолжай сложную операцию, если уже устал или не уверен в шаге.</p></article>
        </div>
      </section>

      <section class="technical-base glass-surface" id="technicalBase">
        <div class="tools-section-heading"><div><span class="dash-eyebrow">02 · TECHNICAL BASE</span><h3>Техническая база</h3><p>Калькуляторы, справочные таблицы и подробные материалы по устройству и особенностям MTB.</p></div><span class="tools-section-mark">02</span></div>
        <div class="technical-shortcuts">
          <button type="button" class="technical-tile" id="openTorqueTool"><span>🔩</span><strong>Моменты затяжки</strong><small>Справочная таблица по узлам</small></button>
          <a class="technical-tile" href="#calculators"><span>∑</span><strong>Калькуляторы</strong><small>SAG, передаточные отношения, единицы</small></a>
          <a class="technical-tile" href="#knowledgeTopics"><span>▤</span><strong>База знаний</strong><small>Стандарты, конструкция и обслуживание</small></a>
        </div>
        <div class="calculators-block" id="calculators">
          <div class="tools-subheading"><h4>Калькуляторы</h4><p>Расчёты показывают арифметический результат; исходные допуски и настройки сверяй с производителем.</p></div>
          <div class="calculator-shell glass-surface" id="mtbCalculator">
            <div class="calculator-toolbar">
              <label class="calculator-mode-label">Тип расчёта
                <select id="calcMode" aria-label="Выбрать калькулятор">
                  <option value="sag">SAG — просадка подвески</option>
                  <option value="gearing">Передаточное отношение</option>
                  <option value="units">Конвертер единиц</option>
                </select>
              </label>
              <label class="calculator-mode-label" id="calcUnitWrap" hidden>Что переводим
                <select id="calcUnitMode" aria-label="Тип конвертации"><option value="pressure">Давление · bar / PSI</option><option value="length">Длина · мм / дюймы</option></select>
              </label>
            </div>
            <p class="calculator-description" id="calcDescription">Рассчитай величину просадки по ходу подвески и проценту SAG.</p>
            <div class="calculator-fields" id="calcFields"></div>
            <div class="calculator-result-panel" aria-live="polite"><span>Результат</span><strong id="calcResult">26 мм</strong></div>
            <div class="calculator-keypad" role="group" aria-label="Цифровая клавиатура калькулятора">
              <button type="button" data-key="7">7</button><button type="button" data-key="8">8</button><button type="button" data-key="9">9</button><button type="button" class="key-action" data-key="back">⌫</button>
              <button type="button" data-key="4">4</button><button type="button" data-key="5">5</button><button type="button" data-key="6">6</button><button type="button" class="key-action" data-key="clear">C</button>
              <button type="button" data-key="1">1</button><button type="button" data-key="2">2</button><button type="button" data-key="3">3</button><button type="button" data-key="minus">±</button>
              <button type="button" class="key-zero" data-key="0">0</button><button type="button" data-key="decimal">,</button>
            </div>
            <p class="calculator-hint">Нажми на поле, чтобы выбрать его, затем вводи число кнопками. Можно также использовать клавиатуру устройства.</p>
          </div>
        </div>
        <div class="knowledge-block" id="knowledgeTopics">
          <div class="tools-subheading"><h4>Техническая библиотека</h4><p>Категории для будущих подробных материалов, схем и сравнительных таблиц.</p></div>
          <div class="knowledge-grid">
            <article class="knowledge-card"><span>🚲</span><strong>Рамы и геометрия</strong><small>Размеры, reach/stack, стандарты рулевой, каретки и осей.</small></article>
            <article class="knowledge-card"><span>🌀</span><strong>Вилки и амортизаторы</strong><small>Ход, оси, шток, пружины, демпферы и обслуживание.</small></article>
            <article class="knowledge-card"><span>⚙</span><strong>Трансмиссия</strong><small>Цепные линии, кассеты, барабаны, стандарты и диапазоны.</small></article>
            <article class="knowledge-card"><span>🛑</span><strong>Тормоза</strong><small>Крепления калиперов, роторы, колодки и гидролинии.</small></article>
            <article class="knowledge-card"><span>🛞</span><strong>Колёса и покрышки</strong><small>Обода, втулки, спицы, бескамерные стандарты и ширина.</small></article>
            <article class="knowledge-card"><span>🎛</span><strong>Кокпит и посадка</strong><small>Рули, выносы, рулевые, грипсы и эргономика.</small></article>
          </div>
          <p class="knowledge-note">Материалы будут пополняться по категориям. Для каждого стандарта будут указаны область применения, ограничения и источник производителя.</p>
        </div>
      </section>
    </div>`

  const $ = id => documentRef.getElementById(id)
  const fmt = (value, digits = 2) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(value)
  let activeField = 'sagTravel'
  const values = {sagTravel:'130',sagPercent:'20',gearFront:'32',gearRear:'51',pressureValue:'1.4',lengthValue:'35'}
  const configs = {
    sag: { description: 'Рассчитай величину просадки по ходу подвески и проценту SAG.', fields: [['sagTravel','Ход подвески','130','мм'],['sagPercent','Просадка','20','%']] },
    gearing: { description: 'Отношение количества зубьев передней звезды к задней.', fields: [['gearFront','Звезда спереди','32','зуб.'],['gearRear','Звезда сзади','51','зуб.']] },
    pressure: { description: 'Перевод единиц давления. Это только конвертация, не рекомендация настройки.', fields: [['pressureValue','Значение','1.4','']] },
    length: { description: 'Перевод миллиметров в дюймы и обратно.', fields: [['lengthValue','Значение','35','']] }
  }
  const mode = () => $('calcMode').value
  const activeConfig = () => mode() === 'units' ? configs[$('calcUnitMode').value] : configs[mode()]
  const renderFields = () => {
    const config = activeConfig()
    if (!config.fields.some(field => field[0] === activeField)) activeField = config.fields[0][0]
    $('calcDescription').textContent = config.description
    const unitControls = mode()==='units' ? ($('calcUnitMode').value==='pressure' ? '<div class="calculator-unit-selects"><label>Из<select id="pressureFrom"><option value="bar">bar</option><option value="psi">PSI</option></select></label><label>В<select id="pressureTo"><option value="psi">PSI</option><option value="bar">bar</option></select></label></div>' : '<div class="calculator-unit-selects"><label>Из<select id="lengthFrom"><option value="mm">мм</option><option value="in">дюймы</option></select></label><label>В<select id="lengthTo"><option value="in">дюймы</option><option value="mm">мм</option></select></label></div>') : ''
    $('calcFields').innerHTML = config.fields.map(([id,label,value,unit]) => `<button type="button" class="calculator-field${id===activeField?' is-active':''}" data-field="${id}" aria-pressed="${id===activeField}"><span>${label}</span><strong id="${id}">${values[id] ?? value}</strong><small>${unit}</small></button>`).join('') + unitControls
    $('calcFields').querySelectorAll('[data-field]').forEach(button => button.addEventListener('click', () => { activeField = button.dataset.field; renderFields() }))
    $('calcFields').querySelectorAll('select').forEach(select => select.addEventListener('change', calculate))
    calculate()
  }
  const value = id => Number(String(values[id] ?? 0).replace(',', '.'))
  const calculate = () => {
    let result = 'Проверь значения'
    if (mode() === 'sag') { const v=value('sagTravel')*value('sagPercent')/100; if(value('sagTravel')>0 && value('sagPercent')>0 && value('sagPercent')<=100) result=`${fmt(v,1)} мм` }
    else if (mode() === 'gearing') { const a=value('gearFront'),b=value('gearRear'); if(a>0&&b>0) result=`${fmt(a/b,2)} : 1` }
    else if ($('calcUnitMode').value === 'pressure') { const n=value('pressureValue'), from=$('pressureFrom')?.value || 'bar', to=$('pressureTo')?.value || 'psi'; const v=from===to?n:from==='bar'?n*14.5038:n/14.5038; if(n>=0) result=`${fmt(v,2)} ${to==='bar'?'bar':'PSI'}` }
    else { const n=value('lengthValue'), from=$('lengthFrom')?.value || 'mm', to=$('lengthTo')?.value || 'in'; const v=from===to?n:from==='mm'?n/25.4:n*25.4; if(n>=0) result=`${fmt(v,2)} ${to==='mm'?'мм':'″'}` }
    $('calcResult').textContent=result
  }
  const updateField = next => {
    const el = $(activeField); if (!el) return
    let current=el.textContent.replace(',','.');
    if(next==='clear') current='0'; else if(next==='back') current=current.length>1?current.slice(0,-1):'0'; else if(next==='decimal') { if(!current.includes('.')) current+='.' }
    else if(next==='minus') current=current.startsWith('-')?current.slice(1):'-'+current
    else current=current==='0'?next:current+next
    values[activeField]=current; el.textContent=current; calculate()
  }
  $('calcMode').addEventListener('change', () => { $('calcUnitWrap').hidden=mode()!=='units'; activeField=''; renderFields() })
  $('calcUnitMode').addEventListener('change', () => { activeField=''; renderFields() })
  $('calcUnitWrap').hidden=true
  $('mtbCalculator').querySelectorAll('[data-key]').forEach(button => button.addEventListener('click', () => updateField(button.dataset.key)))
  $('mtbCalculator').addEventListener('keydown', event => { if (/^[0-9]$/.test(event.key)) updateField(event.key); else if(event.key==='Backspace') updateField('back'); else if(event.key==='Delete') updateField('clear'); else if(event.key===','||event.key==='.') updateField('decimal') })
  $('openTorqueTool').addEventListener('click', onOpenTorque)
  renderFields()
}
