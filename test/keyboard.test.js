import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keyboardMap, raceKeys } from '../client/keyboard.js'
import { preferences } from '../client/preferences.js'

const saved = data => preferences(JSON.stringify(data))
const stock = preferences(null)
test('factory bindings include physical alternates with independent releases', () => {
  assert.deepEqual(raceKeys(), {
    left: 'A',
    right: 'D',
    gas: 'W',
    brake: 'S',
    drift: 'Space',
    boost: 'Shift',
    use: 'E',
    swap: 'Q'
  })
  const map = keyboardMap(stock.keyboard)
  assert.deepEqual(
    { ...map },
    {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'gas',
      ArrowDown: 'brake',
      Enter: 'use',
      NumpadEnter: 'use',
      KeyA: 'left',
      KeyD: 'right',
      KeyW: 'gas',
      KeyS: 'brake',
      Space: 'drift',
      ShiftLeft: 'boost',
      ShiftRight: 'boost',
      KeyE: 'use',
      KeyQ: 'swap'
    }
  )
  assert.equal(map.constructor, undefined)
})

test('a keyboard profile survives storage and keeps one Shift action for either side', () => {
  const keyboard = {
    left: 'KeyJ',
    right: 'KeyL',
    gas: 'KeyI',
    brake: 'KeyK',
    boost: 'Numpad7',
    use: 'Digit1',
    drift: 'KeyO',
    swap: 'Shift'
  }
  const settings = saved({ keyboard, pairDrift: true, tapBoost: true })
  assert.deepEqual(saved(settings), settings)
  assert.equal(settings.tapBoost, true)
  const map = keyboardMap(settings.keyboard)
  assert.deepEqual([map.KeyI, map.Numpad7, map.ShiftLeft, map.ShiftRight], ['gas', 'boost', 'swap', 'swap'])
  for (const code of ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyE', 'KeyQ', 'Space'])
    assert.equal(map[code], undefined)
  assert.deepEqual(raceKeys(settings), {
    left: 'J',
    right: 'L',
    gas: 'I',
    brake: 'K',
    boost: 'Num 7',
    use: '1',
    drift: 'O',
    swap: 'Shift'
  })
})

test('invalid profiles recover all race keys and preserve sound, camera and boost preferences', () => {
  const settings = { music: 0.44, camera: 'wide', pairDrift: true, tapBoost: true }
  for (const gas of [
    null,
    undefined,
    false,
    ['KeyF'],
    'KeyD',
    'Shift',
    'Space',
    'Escape',
    'Tab',
    'Enter',
    'NumpadEnter',
    'ArrowUp',
    'ShiftRight',
    'ShiftLeft',
    'ControlLeft',
    'F1',
    '__proto__',
    'constructor',
    'KeyF\n',
    'KeyAA',
    'Numpad101',
    'DigitX',
    'Key<'
  ]) {
    const keyboard = { ...stock.keyboard, left: 'KeyF', gas }
    const data = saved({ ...settings, keyboard, keyCaps: { KeyD: 'Ω' } })
    assert.deepEqual(data, saved(settings))
  }
  assert.deepEqual(saved({ keyboard: [stock.keyboard] }), stock)
})

test('only bound letter and number keycaps survive layout fallback', () => {
  const keyboard = { ...stock.keyboard, gas: 'KeyZ', use: 'Digit1', swap: 'Numpad2' }
  const keyCaps = {
    KeyA: 'q',
    KeyD: '<script>',
    KeyZ: 'щ',
    Digit1: '&',
    KeyT: 't',
    Space: 'S',
    Shift: 'U',
    Numpad2: 'X'
  }
  const settings = saved({ keyboard, keyCaps })
  assert.deepEqual(settings.keyCaps, { KeyA: 'q', KeyZ: 'щ', Digit1: '&' })
  assert.deepEqual(raceKeys(settings), {
    left: 'Q',
    right: 'D',
    gas: 'Щ',
    brake: 'S',
    boost: 'Shift',
    use: '&',
    drift: 'Space',
    swap: 'Num 2'
  })
})
