import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToolsScreen } from './screen.js'

function el(value='') { return {value, textContent:'', hidden:false, listeners:{}, addEventListener(type,fn){this.listeners[type]=fn}, querySelectorAll(){return []}} }
function harness() {
  const main={innerHTML:''}
  const ids=['calcMode','calcUnitMode','calcUnitWrap','calcDescription','calcFields','calcResult','mtbCalculator','openTorqueTool','sagTravel','sagPercent','gearFront','gearRear','pressureValue','lengthValue']
  const elements=Object.fromEntries(ids.map(id=>[id,el(id==='calcMode'?'sag':id==='calcUnitMode'?'pressure':'' )]))
  elements.calcFields.querySelectorAll=()=>[]
  elements.mtbCalculator.querySelectorAll=()=>[]
  return {main,elements,documentRef:{getElementById:id=>elements[id]}}
}

test('tools page uses one compact calculator with three selectable modes and a numeric keypad',()=>{
  const h=harness(); renderToolsScreen({...h,onOpenTorque(){}})
  assert.match(h.main.innerHTML,/id="calcMode"/)
  assert.match(h.main.innerHTML,/value="sag"/)
  assert.match(h.main.innerHTML,/value="gearing"/)
  assert.match(h.main.innerHTML,/value="units"/)
  for(const key of ['0','1','2','3','4','5','6','7','8','9','back','clear']) assert.match(h.main.innerHTML,new RegExp(`data-key="${key}"`))
  assert.match(h.main.innerHTML,/calculator-shell/)
  assert.doesNotMatch(h.main.innerHTML,/calculator-grid/)
})

test('calculator defaults and mode selector initialize correctly',()=>{
  const h=harness(); renderToolsScreen({...h,onOpenTorque(){}})
  assert.equal(h.elements.calcResult.textContent,'26 мм')
  assert.equal(h.elements.calcDescription.textContent,'Рассчитай величину просадки по ходу подвески и проценту SAG.')
  assert.equal(h.elements.calcUnitWrap.hidden,true)
  h.elements.calcMode.value='units'; h.elements.calcMode.listeners.change()
  assert.equal(h.elements.calcUnitWrap.hidden,false)
  assert.match(h.elements.calcDescription.textContent,/Перевод единиц давления/)
})

test('torque reference shortcut remains connected',()=>{
  const h=harness(); let opened=false; renderToolsScreen({...h,onOpenTorque(){opened=true}})
  h.elements.openTorqueTool.listeners.click(); assert.equal(opened,true)
})
