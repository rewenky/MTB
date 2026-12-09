// Чистый движок совместимости: получает детали и возвращает массив проверок.
// Не обращается к DOM, IndexedDB или состоянию интерфейса.
export function evaluateCompatibility(parts, getEffectiveEcosystem) {
  const { frame, fork, crank, bb, cassette, rder, shifter, chain, fBrake, rBrake, fHub, rHub, fRotor, rRotor, handlebar, stem, grips, headset, rearShock, fRim, rRim, fTire, rTire } = parts
  const wheelSetup = parts.wheelSetup || { front: { system: 'Не указано', tubeType: 'Не указано', insert: 'Не указано' }, rear: { system: 'Не указано', tubeType: 'Не указано', insert: 'Не указано' } }
  const checks = []
  const push = (status, label, detail) => checks.push({ status, label, detail })

      const steerType = v => /^(Конус|1\.5)/.test(v) ? 'tapered' : 'straight'
      const headNorm = v => { const m = String(v).match(/(EC|ZS|IS)/); return m ? m[0] : null; }

      const RULES = [
        { name: 'Каретка ↔ Рама', a: frame, fA: 'bb', b: bb, fB: 'standard', msg: 'Стандарт каретки не совпадает со стаканом рамы' },
        { name: 'Вал каретки ↔ Система', a: bb, fA: 'spindle', b: crank, fB: 'spindle', msg: 'Диаметр вала не совпадает' },
        { name: 'Задний тормоз ↔ Рама', a: frame, fA: 'brakeMount', b: rBrake, fB: 'mount', adaptable: true, msg: 'Крепления различаются; проверьте наличие подходящего адаптера' },
        { name: 'Передний тормоз ↔ Вилка', a: fork, fA: 'brakeMount', b: fBrake, fB: 'mount', adaptable: true, msg: 'Крепления различаются; проверьте наличие подходящего адаптера' },
        { name: 'Задняя втулка ↔ Рама', a: frame, fA: 'rearAxle', b: rHub, fB: 'axle', msg: 'Ось втулки не подходит к дропаутам рамы' },
        { name: 'Передняя втулка ↔ Вилка', a: fork, fA: 'axle', b: fHub, fB: 'axle', msg: 'Ось втулки не подходит к дропаутам вилки' },
        { name: 'Кассета ↔ Барабан', a: cassette, fA: 'freehub', b: rHub, fB: 'freehub', msg: 'Барабан втулки не подходит для этой кассеты' },
        { name: 'Передний ротор ↔ Втулка', a: fHub, fA: 'rotorMount', b: fRotor, fB: 'mount', msg: 'Крепление ротора (6-bolt/Center Lock) не совпадает' },
        { name: 'Задний ротор ↔ Втулка', a: rHub, fA: 'rotorMount', b: rRotor, fB: 'mount', msg: 'Крепление ротора не совпадает' },
        { name: 'Руль ↔ Вынос', a: handlebar, fA: 'clamp', b: stem, fB: 'barClamp', msg: 'Диаметр руля не подходит к выносу' },
        { name: 'Рулевая ↔ Вилка', a: headset, fA: 'steerer', b: fork, fB: 'steerer', norm: steerType, msg: 'Шток вилки не подходит к рулевой' },
        { name: 'Рулевая ↔ Рама', a: frame, fA: 'headset', b: headset, fB: 'headsetType', norm: headNorm, msg: 'Тип рулевой не подходит к раме' },
        { name: 'Длина аморта ↔ Рама', a: frame, fA: 'shockLength', b: rearShock, fB: 'length', msg: 'Длина амортизатора не совпадает с рамой' },
        { name: 'Ход штока ↔ Рама', a: frame, fA: 'shockStroke', b: rearShock, fB: 'stroke', msg: 'Ход штока амортизатора не совпадает с рамой' },
        { name: 'Крепление аморта ↔ Рама', a: frame, fA: 'shockMount', b: rearShock, fB: 'mount', msg: 'Тип крепления амортизатора не совпадает' }
      ]

      RULES.forEach(r => {
        if (!r.a || !r.b) return
        const rawA = r.a[r.fA], rawB = r.b[r.fB]
        if (!rawA || !rawB) {
          push('unknown', r.name, `Не хватает данных для проверки: ${!rawA ? (r.a === frame ? 'рамы/первого компонента' : 'первого компонента') : ''}${!rawA && !rawB ? ' и ' : ''}${!rawB ? 'второго компонента' : ''}`)
          return
        }
        const n = r.norm || (x => x)
        const valA = String(rawA), valB = String(rawB)
        const normA = n(valA), normB = n(valB)
        if (normA === null || normB === null || normA === 'undefined' || normB === 'undefined') {
          push('unknown', r.name, 'Не удалось распознать один из стандартов')
          return
        }
        const ok = normA === normB
        push(ok ? 'ok' : (r.adaptable ? 'warn' : 'fail'), r.name, ok ? valA : `${r.msg}: ${valA} против ${valB}`)
      })

      // Умная проверка колес (Mullet)
      if (frame && frame.wheelSize && fork && fork.wheelSize) {
        const frameFront = frame.wheelSize === 'Mullet' ? '29"' : frame.wheelSize;
        const frameRear = frame.wheelSize === 'Mullet' ? '27.5"' : frame.wheelSize;
        const forkFront = fork.wheelSize === 'Mullet' ? '29"' : fork.wheelSize;
        
        if (frameFront === forkFront) {
          push('ok', 'Переднее колесо (рама + вилка)', `Совпадают: ${frameFront}`)
        } else if (frameFront === '27.5"' && forkFront === '29"') {
          push('warn', 'Переднее колесо (рама + вилка)', `Вилка рассчитана на 29", рама — на 27.5". Возможны изменения геометрии и клиренса; совместимость нужно подтвердить у производителя рамы/вилки.`)
        } else {
          push('fail', 'Переднее колесо (рама + вилка)', `Размер вилки 27.5" не соответствует переднему колесу 29".`)
        }

        if (fRim && fRim.wheelSize) {
          push(fRim.wheelSize === frameFront ? 'ok' : 'fail', 'Передний обод ↔ Рама', `Рама ожидает ${frameFront}, обод указан ${fRim.wheelSize}`)
        } else {
          push('unknown', 'Передний обод ↔ Рама', `Не указан диаметр переднего обода; ожидается ${frameFront}.`)
        }
        if (rRim && rRim.wheelSize) {
          push(rRim.wheelSize === frameRear ? 'ok' : 'fail', 'Задний обод ↔ Рама', `Рама ожидает ${frameRear}, обод указан ${rRim.wheelSize}`)
        } else {
          push('unknown', 'Задний обод ↔ Рама', `Не указан диаметр заднего обода; ожидается ${frameRear}.`)
        }
      }

      // 1. Клиренс покрышек
      if (fork && fork.maxTireWidth && fTire && fTire.width) {
        const maxW = parseFloat(fork.maxTireWidth), tireW = parseFloat(fTire.width)
        if (!isNaN(maxW) && !isNaN(tireW)) {
          push(tireW <= maxW ? 'ok' : 'warn', 'Передняя покрышка ↔ Вилка (клиренс)', `Макс. вилки: ${maxW}" / Покрышка: ${tireW}". ${tireW > maxW ? '⚠️ Реальная ширина может быть больше, проверьте зазор вручную.' : ''}`)
        }
      }
      if (frame && frame.maxTireWidth && rTire && rTire.width) {
        const maxW = parseFloat(frame.maxTireWidth), tireW = parseFloat(rTire.width)
        if (!isNaN(maxW) && !isNaN(tireW)) {
          push(tireW <= maxW ? 'ok' : 'warn', 'Задняя покрышка ↔ Рама (клиренс)', `Макс. рамы: ${maxW}" / Покрышка: ${tireW}". ${tireW > maxW ? '⚠️ Реальная ширина может быть больше, проверьте зазор вручную.' : ''}`)
        }
      }

      if (frame && frame.maxChainring && crank && crank.chainringSize) {
        push(Number(crank.chainringSize) <= Number(frame.maxChainring) ? 'ok' : 'fail', 'Звезда ↔ Рама (макс.)', `Система: ${crank.chainringSize}T / Рама макс: ${frame.maxChainring}T`)
      }
      if (fork && fork.maxRotor && fRotor && fRotor.diameter) {
        push(Number(fRotor.diameter) <= Number(fork.maxRotor) ? 'ok' : 'fail', 'Передний ротор ≤ макс. вилки', `Ротор: ${fRotor.diameter} мм / Макс. вилки: ${fork.maxRotor} мм`)
      }
      if (frame && frame.maxRotor && rRotor && rRotor.diameter) {
        push(Number(rRotor.diameter) <= Number(frame.maxRotor) ? 'ok' : 'fail', 'Задний ротор ≤ макс. рамы', `Ротор: ${rRotor.diameter} мм / Макс. рамы: ${frame.maxRotor} мм`)
      }
      
      // Проверка чейнлайна
      if (frame && frame.chainline && crank && crank.chainline) {
        const diff = Math.abs(Number(frame.chainline) - Number(crank.chainline))
        let status = 'warn'
        let note = ''
        if (diff <= 2) { status = 'ok' } 
        else { note = `(Разница ${diff} мм. Это допустимо на некоторых рамах, но может вызвать перекос цепи. Проверьте зазор.)` }
        push(status, 'Чейнлайн (Линия цепи)', `Рама: ${frame.chainline} мм / Система: ${crank.chainline} мм ${note}`)
      }
      else if (frame && crank) push('unknown', 'Чейнлайн (Линия цепи)', 'Не хватает значения рекомендованного чейнлайна рамы или фактического чейнлайна системы.')

      const speedParts = [{ item: cassette, label: 'Кассета' }, { item: rder, label: 'Переключатель' }, { item: shifter, label: 'Манетка' }, { item: chain, label: 'Цепь' }].filter(p => p.item)
      if (speedParts.length >= 2) {
        const withSp = speedParts.filter(p => p.item.speeds), withoutSp = speedParts.filter(p => !p.item.speeds), uniq = [...new Set(withSp.map(p => p.item.speeds))]
        if (uniq.length > 1) push('fail', 'Количество скоростей', `Разные стандарты: ${uniq.join(' / ')}`)
        else if (withoutSp.length > 0) push('unknown', 'Количество скоростей', `Не указано у: ${withoutSp.map(p => p.label).join(', ')}`)
        else if (uniq.length === 1) push('ok', 'Количество скоростей', `Все: ${uniq[0]}-speed`)
      }

      const ecoParts = [{ role: 'crankset', item: crank, label: 'Система' }, { role: 'cassette', item: cassette, label: 'Кассета' }, { role: 'rearDerailleur', item: rder, label: 'Переключатель' }, { role: 'shifter', item: shifter, label: 'Манетка' }, { role: 'chain', item: chain, label: 'Цепь' }].filter(p => p.item)
      if (ecoParts.length >= 2) {
        const normalizedEco = ecoParts.map(p => ({ ...p, eco: getEffectiveEcosystem(p.item) }))
        const withEco = normalizedEco.filter(p => p.eco)
        const withoutEco = normalizedEco.filter(p => !p.eco)
        const uniq = [...new Set(withEco.map(p => p.eco))]
        if (uniq.length > 1) push('fail', 'Семейство групсета', `Разные экосистемы: ${uniq.join(' / ')}`)
        else if (withoutEco.length) push('unknown', 'Семейство групсета', `Нужно уточнить: ${withoutEco.map(p => p.label).join(', ')}`)
        else if (uniq.length === 1) push('ok', 'Семейство групсета', `Все из: ${uniq[0]}`)
      }

      const isSramAxs = item => item && item.ecosystem === 'SRAM Eagle AXS'
      const isSramMechanical = item => item && item.ecosystem === 'SRAM Eagle (механика)'
      if (rder && shifter && (isSramAxs(rder) || isSramMechanical(rder)) && (isSramAxs(shifter) || isSramMechanical(shifter))) {
        if (isSramAxs(rder) !== isSramAxs(shifter)) {
          push('warn', 'Манетка ↔ Переключатель (SRAM Eagle)', 'Механическая и AXS-системы управления различаются; используйте совместимую пару манетки и переключателя.')
        } else {
          push('ok', 'Манетка ↔ Переключатель (SRAM Eagle)', isSramAxs(rder) ? 'Оба компонента AXS' : 'Оба компонента механические')
        }
      }

      const usesTransmission = ecoParts.some(p => getEffectiveEcosystem(p.item) === 'SRAM Eagle Transmission (T-Type, UDH)')
      if (usesTransmission && frame) {
        if (frame.udh === 'Да') push('ok', 'UDH (Петух) для Transmission', 'Рама поддерживает UDH')
        else if (frame.udh === 'Нет') push('fail', 'UDH (Петух) для Transmission', '❌ SRAM Transmission требует раму с UDH. У этой рамы его нет.')
        else push('unknown', 'UDH (Петух) для Transmission', '❓ Не указано, есть ли UDH на раме')
      }

      const checkTire = (rim, tire, label) => {
        if (rim && rim.innerWidth && tire && tire.width) {
          const rimW = parseFloat(rim.innerWidth), tireW = parseFloat(tire.width)
          if (!isNaN(rimW) && !isNaN(tireW)) {
            let status = 'ok', ideal = ''
            if (rimW <= 23) { ideal = '2.0" - 2.25"'; if (tireW < 1.9 || tireW > 2.4) status = 'warn' }
            else if (rimW <= 28) { ideal = '2.1" - 2.5"'; if (tireW < 2.0 || tireW > 2.6) status = 'warn' }
            else if (rimW <= 34) { ideal = '2.3" - 2.6"'; if (tireW < 2.2 || tireW > 2.8) status = 'warn' }
            else { ideal = '2.5" - 3.0+"'; if (tireW < 2.4 || tireW > 3.5) status = 'warn' }
            push(status, label, `Обод: ${rimW}мм / Покрышка: ${tireW}". Идеально: ${ideal}`)
          }
        }
      }
      checkTire(fRim, fTire, 'Переднее колесо (Обод ↔ Покрышка)')
      checkTire(rRim, rTire, 'Заднее колесо (Обод ↔ Покрышка)')

      // Система колеса: проверяем только подтверждённые характеристики компонентов.
      const checkWheelSystem = (side, rim, tire, label) => {
        const setup = wheelSetup[side]
        if (!setup || (!rim && !tire && setup.system === 'Не указано')) return

        if (!['Tubeless', 'Камера'].includes(setup.system)) {
          push('unknown', `${label}: система`, 'Не указано, используется Tubeless или камера.')
          return
        }

        const insertKnown = ['Нет', 'Tire Insert'].includes(setup.insert)
        const insertText = setup.insert === 'Tire Insert' ? ' + Tire Insert' : ''

        if (setup.system === 'Камера') {
          if (!['Бутиловая', 'TPU'].includes(setup.tubeType)) {
            push('unknown', `${label}: тип камеры`, 'Не указано, используется бутиловая или TPU-камера.')
          } else {
            push('info', `${label}: конфигурация`, `Камера ${setup.tubeType}${insertText}. Вставка — отдельный параметр; её совместимость зависит от конкретной модели.`)
          }
          if (!insertKnown) push('unknown', `${label}: вставка`, 'Не указано, установлена ли вставка.')
          else if (setup.insert === 'Tire Insert') push('info', `${label}: Tire Insert`, 'Вставка выбрана. Проверка её совместимости с конкретной покрышкой и ободом требует данных производителя.')
          return
        }

        if (rim) {
          if (rim.tubelessReady === 'Да') push('ok', `${label}: обод Tubeless Ready`, 'В карточке обода указана поддержка бескамерной установки.')
          else if (rim.tubelessReady === 'Нет') push('fail', `${label}: обод Tubeless Ready`, 'В карточке обода указано, что он не поддерживает бескамерную установку.')
          else push('unknown', `${label}: обод Tubeless Ready`, 'Для обода не указано, поддерживает ли он бескамерную установку.')
        } else push('unknown', `${label}: обод Tubeless Ready`, 'Выбери обод, чтобы проверить поддержку бескамерной установки.')

        if (tire) {
          if (tire.airType === 'Бескамерка') push('ok', `${label}: покрышка для Tubeless`, 'В карточке покрышки указан тип «Бескамерка».')
          else if (tire.airType === 'Камера') push('fail', `${label}: покрышка для Tubeless`, 'В карточке покрышки указан тип «Камера», а в настройках выбрана бескамерная система.')
          else push('unknown', `${label}: покрышка для Tubeless`, 'Для покрышки не указан тип установки.')
        } else push('unknown', `${label}: покрышка для Tubeless`, 'Выбери покрышку, чтобы проверить её тип установки.')

        if (!insertKnown) push('unknown', `${label}: вставка`, 'Не указано, установлена ли вставка.')
        else if (setup.insert === 'Tire Insert') push('info', `${label}: Tire Insert`, 'Вставка выбрана. Проверка её совместимости с конкретной покрышкой и ободом требует данных производителя.')
      }
      checkWheelSystem('front', fRim, fTire, 'Переднее колесо')
      checkWheelSystem('rear', rRim, rTire, 'Заднее колесо')

      // 2. Емкость переключателя (Кассета ↔ Переключатель)
      if (cassette && cassette.range && rder && rder.maxCassette) {
        const rangeMatch = cassette.range.match(/-(\d+)T/i) || cassette.range.match(/(\d+)T/i)
        const maxCog = rangeMatch ? parseInt(rangeMatch[1]) : null
        
        const rderNumbers = String(rder.maxCassette).match(/\d+/g)
        const maxRder = rderNumbers ? Math.max(...rderNumbers.map(Number)) : null

        if (maxCog && maxRder) {
          push(maxCog <= maxRder ? 'ok' : 'fail', 'Максимальная звезда кассеты ↔ Переключатель', `Макс. звезда кассеты: ${maxCog}T / Переключатель: ${maxRder}T ${maxCog > maxRder ? '(превышен допустимый размер звезды!)' : ''}`)
        }
      }


  return checks
}
