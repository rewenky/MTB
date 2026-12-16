// Проверки размеров колёс, клиренса, сочетания обода и покрышки и типа установки.
export function runWheelChecks(parts, push) {
  const { frame, fork, fRim, rRim, fTire, rTire } = parts
  const wheelSetup = parts.wheelSetup || {
    front: { system: 'Не указано', tubeType: 'Не указано', insert: 'Не указано' },
    rear: { system: 'Не указано', tubeType: 'Не указано', insert: 'Не указано' }
  }
      // Размеры колёс проверяются независимо: отсутствие вилки не должно
      // отключать проверку переднего и заднего ободов относительно рамы.
      if (frame) {
        if (!frame.wheelSize) {
          push('unknown', 'Размер колёс ↔ Рама', 'В карточке рамы не указан размер колёс.')
        } else {
          const frameFront = frame.wheelSize === 'Mullet' ? '29"' : frame.wheelSize
          const frameRear = frame.wheelSize === 'Mullet' ? '27.5"' : frame.wheelSize

          if (fork) {
            if (!fork.wheelSize) {
              push('unknown', 'Переднее колесо (рама + вилка)', 'В карточке вилки не указан размер колеса.')
            } else {
              const forkFront = fork.wheelSize === 'Mullet' ? '29"' : fork.wheelSize
              if (frameFront === forkFront) {
                push('ok', 'Переднее колесо (рама + вилка)', `Совпадают: ${frameFront}`)
              } else if (frameFront === '27.5"' && forkFront === '29"') {
                push('warn', 'Переднее колесо (рама + вилка)', 'Вилка рассчитана на 29", рама — на 27.5". Возможны изменения геометрии и клиренса; совместимость нужно подтвердить у производителя рамы/вилки.')
              } else {
                push('fail', 'Переднее колесо (рама + вилка)', `Размер вилки ${forkFront} не соответствует переднему колесу ${frameFront}.`)
              }
            }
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
      }

      const checkTire = (rim, tire, label) => {
        if (!rim || !tire) return
        const rimW = Number(rim.innerWidth), tireW = Number(tire.width)
        if (!Number.isFinite(rimW) || rimW <= 0 || !Number.isFinite(tireW) || tireW <= 0) {
          push('unknown', label, 'Не хватает корректной внутренней ширины обода и/или ширины покрышки. Укажи положительные значения в миллиметрах и дюймах соответственно.')
          return
        }
        let recommended = '', outside = false
        if (rimW <= 23) { recommended = '2.0"–2.25"'; outside = tireW < 1.9 || tireW > 2.4 }
        else if (rimW <= 28) { recommended = '2.1"–2.5"'; outside = tireW < 2.0 || tireW > 2.6 }
        else if (rimW <= 34) { recommended = '2.3"–2.6"'; outside = tireW < 2.2 || tireW > 2.8 }
        else { recommended = '2.5"–3.0+"'; outside = tireW < 2.4 || tireW > 3.5 }
        push(outside ? 'warn' : 'info', label,
          `Обод: ${rimW} мм / Покрышка: ${tireW}". Ориентировочный диапазон: ${recommended}. Это предварительная оценка, не подтверждение совместимости: проверь таблицу допустимых сочетаний производителя обода и покрышки.`)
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
}
