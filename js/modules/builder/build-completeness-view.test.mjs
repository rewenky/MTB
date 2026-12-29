import test from 'node:test'
import assert from 'node:assert/strict'
import { renderBuildCompleteness } from './projects-view.js'
import { getBuildCompleteness } from '../../builder/completeness.js'

test('build detail renders completion progress, missing slots and grouped status', () => {
 const result = getBuildCompleteness({ frame:{ isSuspension:false }, fork:{ wheelSize:29, steerer:'tapered', travel:120, axle:'Boost', brakeMount:'Post Mount' } })
 const html = renderBuildCompleteness(result)
 assert.match(html,/Комплектность сборки/)
 assert.match(html,/role="progressbar"/)
 assert.match(html,/Ещё не выбрано/)
 assert.match(html,/Трансмиссия/)
 assert.match(html,/основных позиций/)
})

test('build detail reports full completeness without listing missing parts', () => {
 const html = renderBuildCompleteness(getBuildCompleteness({ frame:{ isSuspension:false }, fork:{ wheelSize:29, steerer:'tapered', travel:120, axle:'Boost', brakeMount:'Post Mount' }, crank:{ speeds:11, spindle:'24mm', chainringSize:32 }, bb:{ standard:'BSA', spindle:'24mm' }, cassette:{ speeds:11, freehub:'HG', range:'11-51' }, rder:{ speeds:11, maxCassette:51 }, shifter:{ speeds:11 }, chain:{ speeds:11 }, fBrake:{ mount:'PM', brakeType:'hydraulic' }, rBrake:{ mount:'PM', brakeType:'hydraulic' }, fRotor:{ diameter:180, mount:'6-bolt', thickness:1.8 }, rRotor:{ diameter:180, mount:'6-bolt', thickness:1.8 }, fHub:{ axle:'15x110', rotorMount:'6-bolt' }, rHub:{ axle:'12x148', freehub:'HG', rotorMount:'6-bolt' }, fRim:{ wheelSize:29, innerWidth:30 }, rRim:{ wheelSize:29, innerWidth:30 }, fTire:{ width:2.3 }, rTire:{ width:2.3 }, handlebar:{ clamp:31.8 }, stem:{ barClamp:31.8 }, grips:{}, headset:{ headsetType:'ZS', steerer:'tapered' } }))
 assert.match(html,/100%/)
 assert.match(html,/Все основные позиции выбраны/)
 assert.doesNotMatch(html,/Ещё не выбрано/)
})
