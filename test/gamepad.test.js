import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGamepad } from '../client/gamepad.js'

const idle = { steer: 0, gas: false, brake: false, drift: false, boost: false }
function device(id = 'standard A') {
  return {
    mapping: 'standard',
    connected: true,
    id,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    set(...buttons) {
      this.buttons.forEach((b, i) => {
        b.pressed = buttons.includes(i)
        b.value = b.pressed ? 1 : 0
      })
    }
  }
}

function fixture(options = {}) {
  const first = device()
  const devices = [first]
  const changes = [],
    actions = []
  let time = 0
  const doc = Object.assign(new EventTarget(), {
    body: { dataset: { view: 'race' } },
    hidden: false,
    focused: true,
    hasFocus: () => doc.focused,
    items: [],
    querySelectorAll: () => doc.items,
    querySelector: () => null,
    getElementById: () => dialog
  })
  const dialog = {
    open: false,
    dataset: { screen: 'exit' },
    items: [],
    querySelectorAll: () => dialog.items,
    querySelector: () => null,
    close: () => {
      dialog.open = false
    }
  }
  function button(action, x, y) {
    const item = Object.assign(new EventTarget(), {
      dataset: { act: action },
      classList: { contains: () => false },
      getClientRects: () => (item.hidden ? [] : [{}]),
      getBoundingClientRect: () => ({ left: x, top: y, width: 80, height: 35 }),
      closest: () => null,
      matches: s => s === '[data-act="' + action + '"]',
      focus: () => {
        doc.activeElement = item
      },
      click: () => {
        actions.push(action)
      },
      setAttribute() {},
      removeAttribute() {},
      scrollIntoView() {},
      isConnected: true
    })
    return item
  }
  const pad = createGamepad({
    navigator: { getGamepads: () => devices },
    document: doc,
    change: use => changes.push({ ...pad.mix(idle), use }),
    back: () => actions.push('back'),
    start: () => {
      dialog.open = true
      actions.push('start')
    },
    ...options
  })
  function step(ms = 20) {
    pad.poll((time += ms))
    return pad.mix(idle)
  }
  function press(...buttons) {
    first.set(...buttons)
    return step()
  }
  step()
  return { pad, first, devices, doc, dialog, button, changes, actions, step, press }
}

test('standard controls, deadzone, proportional steering and trigger hysteresis', () => {
  const { first, step, press, pad } = fixture()
  first.axes[0] = 0.14
  assert.deepEqual(step(), idle)
  first.axes[0] = 0.6
  assert.ok(step().steer > 0.35 && step().steer < 0.6)
  first.axes[0] = -1.4
  assert.equal(step().steer, -1)
  first.axes[0] = NaN
  assert.equal(step().steer, 0)
  assert.deepEqual(press(15, 0, 2, 7), { steer: 1, gas: true, brake: false, drift: true, boost: true })
  assert.equal(pad.mix({ ...idle, steer: -1 }).steer, -1)
  assert.equal(press(14, 15).steer, 0)
  assert.deepEqual(press(6, 7), { ...idle, brake: true })
  assert.equal(pad.mix({ ...idle, gas: true }).gas, false)
  press()
  first.buttons[7].value = 0.3
  assert.equal(step().gas, true)
  first.buttons[7].value = 0.2
  assert.equal(step().gas, true)
  first.buttons[7].value = 0.1
  assert.deepEqual(step(), idle)
})

test('one pickup per press across B and shoulders and rate-limited analog updates', () => {
  const { changes, first, press, step } = fixture()
  press(1)
  for (let i = 0; i < 60; i++) step()
  press(1, 4)
  press(4)
  press()
  press(4)
  press()
  press(5)
  press()
  assert.equal(changes.filter(c => c.use).length, 3)
  changes.length = 0
  for (let i = 0; i < 500; i++) {
    first.axes[0] = i % 2 ? 1 : -1
    step(2)
  }
  assert.ok(changes.length > 10 && changes.length <= 31)
  first.axes[0] = 0
  step(1)
  assert.equal(changes.at(-1).steer, 0)
})

test('short gamepad steering corrections can borrow one send without losing neutral', () => {
  for (const dpad of [false, true]) {
    const { first, step, changes } = fixture()
    function steer(value, ms) {
      if (dpad) first.set(...(value ? [value > 0 ? 15 : 14] : []))
      else first.axes[0] = value
      assert.equal(step(ms).steer, value)
    }
    steer(1, 17)
    steer(0, 51)
    steer(1, 16)
    steer(-1, 17)
    steer(0, 16)
    assert.deepEqual(
      changes.map(c => c.steer),
      [1, 0, 1, -1, 0]
    )
  }
})

test('a heartbeat carrying a partial stick sample cannot strand the recovered steering', () => {
  const { pad, first, step, changes } = fixture()
  first.axes[0] = 1
  step(16.7)
  first.axes[0] = 0.7
  assert.equal(step(16.6).steer, 0.59375)
  assert.equal(changes.length, 1)
  // The network timer transmitted that sample independently of poll.
  pad.inputSent()
  first.axes[0] = 1
  step(16.7)
  assert.deepEqual(
    changes.map(c => c.steer),
    [1, 1]
  )
  step(16.7)
  assert.equal(changes.length, 2)
})

test('rounded RAF timestamps preserve 30 Hz analog updates and neutral chatter stays bounded', () => {
  const { first, step, changes } = fixture()
  let previous = 0
  for (let i = 1; i <= 120; i++) {
    const t = Math.round((1000 * i) / 6) / 10
    first.axes[0] = 0.6 + (i % 4) * 0.05
    step(t - previous)
    previous = t
  }
  assert.ok(changes.length >= 59 && changes.length <= 61)
  first.axes[0] = 0
  step(100)
  changes.length = 0
  for (let i = 0; i < 500; i++) {
    first.axes[0] = i % 2 ? 0 : i % 4 ? 1 : -1
    step(2)
  }
  assert.ok(changes.length <= 62)
  assert.equal(changes.at(-1).steer, 0)
})

test('blur, disconnect and reconnect cannot strand inputs or repeat held actions', () => {
  const { pad, first, devices, changes, doc, press, step } = fixture()
  press(0, 1, 14)
  doc.focused = false
  assert.deepEqual(step(), idle)
  assert.deepEqual(changes.at(-1), { ...idle, use: false })
  doc.focused = true
  assert.deepEqual(step(), idle)
  press()
  assert.equal(press(0).boost, true)
  pad.clear()
  assert.deepEqual(step(), idle)
  press()
  press(1, 14)
  devices[0] = null
  assert.deepEqual(step(), idle)
  devices[0] = first
  assert.deepEqual(step(), idle)
  assert.equal(changes.filter(c => c.use).length, 2)
  press()
  press(0, 2)
  doc.hidden = true
  assert.deepEqual(step(), idle)
})

test('an active second standard controller can take over an idle slot', () => {
  const { devices, step, first } = fixture()
  const second = device('standard B')
  devices.push(null, second)
  step()
  second.set(0, 7)
  assert.equal(step().boost, true)
  first.set(6)
  assert.equal(step().brake, false)
  first.set()
  second.set()
  assert.deepEqual(step(), idle)
  first.set(6)
  assert.equal(step().brake, true)
  first.mapping = ''
  assert.deepEqual(step(), idle)
})

test('an inaccessible Gamepad API leaves existing input alone', () => {
  let checks = 0
  const { pad, step } = fixture({
    navigator: {
      getGamepads() {
        checks++
        throw new Error('Denied')
      }
    }
  })
  for (let i = 0; i < 20; i++) step()
  assert.equal(checks, 1)
  assert.equal(pad.mix(idle), idle)
})

test('held confirmation never clicks twice or becomes boost when a lobby starts', () => {
  const { doc, button, actions, press, step } = fixture()
  doc.body.dataset.view = 'lobby'
  const begin = button('start', 0, 0)
  doc.items = [begin]
  step()
  press(0, 7)
  for (let i = 0; i < 30; i++) step()
  assert.deepEqual(actions, ['start'])
  doc.body.dataset.view = 'race'
  assert.deepEqual(step(), { ...idle, gas: true })
  assert.equal(step().boost, false)
  press()
  assert.equal(press(0).boost, true)
})

test('dialog navigation suppresses driving and B never leaks through as a pickup', () => {
  const { dialog, button, actions, changes, press, step } = fixture()
  dialog.items = [button('close', 0, 0)]
  press(0, 14)
  assert.deepEqual(press(9), idle)
  assert.deepEqual(actions, ['start'])
  assert.equal(dialog.open, true)
  assert.deepEqual(step(), idle)
  assert.equal(dialog.open, true)
  press()
  press(1)
  assert.equal(dialog.open, false)
  assert.deepEqual(step(), idle)
  assert.equal(changes.filter(c => c.use).length, 0)
  press()
  press(1)
  assert.equal(changes.filter(c => c.use).length, 1)
})

test('D-pad ignores hidden controls, restores focus on rebuild and repeats directions only', () => {
  const { doc, button, actions, press, step } = fixture()
  doc.body.dataset.view = 'home'
  const hidden = button('hidden', 0, 40)
  hidden.hidden = true
  const unavailable = button('disabled', 0, 60)
  unavailable.disabled = true
  doc.items = [button('quick', 0, 0), hidden, unavailable, button('multi', 0, 75), button('garage', 0, 120)]
  step()
  press(13)
  assert.equal(doc.activeElement.dataset.act, 'multi')
  step(100)
  assert.equal(doc.activeElement.dataset.act, 'multi')
  step(280)
  assert.equal(doc.activeElement.dataset.act, 'garage')
  press()
  doc.activeElement.isConnected = false
  doc.items[4] = button('garage', 0, 120)
  step()
  assert.equal(doc.activeElement, doc.items[4])
  press(0)
  step(1200)
  assert.deepEqual(actions, ['garage'])
})

test('horizontal slider adjustments bubble input and change without firing a race action', () => {
  const { doc, dialog, button, changes, press, step } = fixture()
  const volume = Object.assign(button('music', 0, 0), {
    type: 'range',
    value: 5,
    stepUp() {
      this.value++
    },
    stepDown() {
      this.value--
    }
  })
  const events = []
  for (const name of ['input', 'change']) volume.addEventListener(name, e => events.push(e.type))
  dialog.open = true
  dialog.dataset.screen = 'settings'
  dialog.items = [volume]
  doc.activeElement = volume
  step()
  press(15)
  step(100)
  assert.equal(volume.value, 6)
  assert.deepEqual(events, ['input', 'change'])
  step(300)
  assert.equal(volume.value, 7)
  press()
  press(14)
  assert.equal(volume.value, 6)
  assert.deepEqual(changes, [])
})

test('vibration observes user preference, focus and device failure', () => {
  let level = false
  const { first, pad, press, doc } = fixture({ vibration: () => level })
  const effects = []
  first.vibrationActuator = {
    playEffect(type, params) {
      effects.push({ type, ...params })
    },
    reset() {
      effects.push('reset')
    }
  }
  press(0)
  pad.rumble(1, 450)
  assert.deepEqual(effects, [])
  level = 0.5
  pad.rumble(1, 450)
  assert.deepEqual(effects[0], {
    type: 'dual-rumble',
    duration: 300,
    strongMagnitude: 0.4,
    weakMagnitude: 0.5
  })
  pad.clear()
  assert.equal(effects.at(-1), 'reset')
  press()
  press(0)
  first.vibrationActuator.playEffect = () => {
    throw new Error('removed')
  }
  assert.doesNotThrow(() => pad.rumble(0.8, 100))
  doc.hidden = true
  assert.doesNotThrow(() => pad.rumble())
})

test('room codes can be entered, corrected and cancelled without a keyboard', () => {
  const { doc, button, press, step, actions } = fixture()
  const label = { textContent: 'Join a room' }
  const field = Object.assign(button('input', 0, 0), {
    id: 'code',
    labels: [label],
    value: '',
    form: {
      requestSubmit() {
        actions.push(field.value)
      }
    },
    setRangeText(value, first, end) {
      field.value = field.value.slice(0, first) + value + field.value.slice(end)
    },
    setSelectionRange(start) {
      field.selection = start
    }
  })
  doc.items = [field]
  doc.body.dataset.view = 'multi'
  step()
  function tap(n) {
    press(n)
    press()
  }
  tap(0)
  tap(12)
  tap(15)
  tap(13)
  assert.equal(field.value, 'B9AAA')
  tap(1)
  assert.equal(field.value, '')
  tap(0)
  tap(12)
  tap(0)
  assert.deepEqual(actions, ['BAAAA'])
  tap(0)
  tap(12)
  tap(0)
  assert.deepEqual(actions, ['BAAAA', 'CAAAA'])
  assert.equal(label.textContent, 'Join a room')
})

test('a modal opening through clearInputs keeps safe focus while Start is held', () => {
  const f = fixture({
    start() {
      f.pad.clear()
      f.dialog.open = true
    }
  })
  const stay = f.button('close', 0, 0)
  f.dialog.items = [stay]
  f.press(9)
  f.step()
  assert.equal(f.dialog.open, true)
  assert.equal(f.doc.activeElement, stay)
  f.press()
  f.press(9)
  assert.equal(f.dialog.open, false)
})

test('typing or clicking takes menu focus away from a held navigation stick', () => {
  const { doc, first, button, step } = fixture()
  doc.body.dataset.view = 'home'
  doc.items = [button('quick', 0, 0), button('multi', 0, 65), button('garage', 0, 130)]
  step()
  first.axes[1] = 1
  step()
  assert.equal(doc.activeElement.dataset.act, 'multi')
  doc.dispatchEvent(new Event('keydown'))
  step(700)
  assert.equal(doc.activeElement.dataset.act, 'multi')
  first.axes[1] = 0
  step()
  first.axes[1] = 1
  step()
  assert.equal(doc.activeElement.dataset.act, 'garage')
})

test('race hints follow the active controller, keyboard and disconnect', () => {
  const { pad, first, doc, press, step } = fixture()
  assert.equal(pad.active, false)
  press(0)
  assert.equal(pad.active, true)
  press()
  assert.equal(pad.active, true)
  doc.dispatchEvent(new Event('keydown'))
  assert.equal(pad.active, false)
  first.axes[0] = 0.65
  step()
  assert.equal(pad.active, true)
  first.connected = false
  step()
  assert.equal(pad.active, false)
})

test('right stick and triggers inspect a parked car without steering, including after a dialog', () => {
  const calls = []
  const { first, doc, dialog, changes, step, press } = fixture({ look: (...args) => calls.push(args) })
  doc.body.dataset.view = 'garage'
  step()
  first.axes[2] = 0.88
  first.axes[3] = -0.4
  press(7)
  assert.equal(calls.length, 1)
  assert.ok(calls[0][0] > 0 && calls[0][1] < 0 && calls[0][2] > 1)
  assert.equal(changes.length, 0)
  dialog.open = true
  step()
  step()
  assert.equal(calls.length, 1)
  dialog.open = false
  press()
  press(6)
  assert.ok(calls.at(-1)[2] < 1)
  doc.body.dataset.view = 'race'
  first.set()
  step()
  const before = calls.length
  const state = press(7)
  assert.equal(state.gas, true)
  assert.equal(state.steer, 0)
  assert.equal(calls.length, before)
})

test('scrolling a guide to either end returns the D-pad to the surrounding controls', () => {
  const { doc, button, step, press } = fixture()
  doc.body.dataset.view = 'lobby'
  const roster = button('drivers', 0, 50)
  roster.classList.contains = key => key === 'book'
  roster.clientHeight = 100
  let offset = 0
  Object.defineProperty(roster, 'scrollTop', {
    get: () => offset,
    set: n => {
      offset = Math.max(0, Math.min(55, n))
    }
  })
  const invite = button('copy', 0, 0),
    start = button('start', 0, 100)
  doc.items = [invite, roster, start]
  step()
  press(12)
  assert.equal(doc.activeElement, roster)
  press()
  press(12)
  assert.equal(doc.activeElement, invite)
  press()
  press(13)
  press()
  press(13)
  assert.equal(doc.activeElement, roster)
  assert.equal(offset, 55)
  press()
  press(13)
  assert.equal(doc.activeElement, start)
})

test('circuit navigation follows scrolled rows past the fixed Close button', () => {
  for (const cols of [1, 2]) {
    const { doc, dialog, button, press } = fixture()
    doc.body.dataset.view = 'solo'
    dialog.open = true
    dialog.dataset.screen = 'circuits'
    const close = button('close', (cols - 1) * 90, 0)
    const cards = ['lido', 'caldera', 'nami', 'spire', 'delta', 'vale'].map((track, i) => {
      const top = Math.floor(i / cols) * 45
      const card = button(track, (i % cols) * 90, top - 45)
      card.dataset = { track }
      card.offsetTop = top
      return card
    })
    dialog.items = [close, ...cards]
    doc.activeElement = cards.at(-1)
    for (let i = cards.length - 1 - cols; i >= -1; i -= cols) {
      press(12)
      assert.equal(doc.activeElement, i < 0 ? close : cards[i])
      press()
    }
    for (let i = cols - 1; i < cards.length; i += cols) {
      press(13)
      assert.equal(doc.activeElement, cards[i])
      press()
    }
    press(14)
    assert.equal(doc.activeElement, cards.at(-cols))
    press(15)
    assert.equal(doc.activeElement, cards.at(-1))
  }
})

test('a clipped roster still visits every entrant between Copy link and Start race', () => {
  const { doc, button, step, press } = fixture()
  doc.body.dataset.view = 'lobby'
  const invite = button('copy', 0, 0)
  const rows = Array.from({ length: 8 }, (_, i) => {
    const row = button('driver', 0, (i + 1) * 40)
    row.dataset.entrant = String(i)
    return row
  })
  const start = button('start', 0, 200)
  doc.items = [invite, ...rows, start]
  step()
  for (const row of [...rows].reverse().concat(invite)) {
    press(12)
    assert.equal(doc.activeElement, row)
    press()
  }
  for (const row of [...rows, start]) {
    press(13)
    assert.equal(doc.activeElement, row)
    press()
  }
})

test('disconnect and controller handoff release a latched action even with no button down', () => {
  let resets = 0
  const { devices, step, press } = fixture({ disconnected: () => resets++ })
  press(0)
  press()
  const second = device('second')
  devices.push(second)
  step()
  assert.equal(resets, 0)
  second.set(0)
  assert.equal(step().boost, true)
  assert.equal(resets, 1)
  second.set()
  step()
  devices.fill(null)
  step()
  step()
  assert.equal(resets, 2)
})

test('Y requests a single swap without firing an item and can be pressed with B', () => {
  const actions = []
  const { press } = fixture({ change: (use, swap) => actions.push([use, swap]) })
  press(3)
  press(3)
  press()
  press(3, 1)
  assert.deepEqual(actions, [
    [false, true],
    [true, true]
  ])
})

test('after finishing, bumpers cycle cameras once per press without triggering items', () => {
  const cameras = []
  const { press, changes, actions } = fixture({
    watch(step) {
      cameras.push(step)
      return true
    }
  })
  press(4)
  press(4)
  press()
  press(5)
  press()
  press(15)
  press()
  press(14)
  press()
  assert.deepEqual(cameras, [-1, 1, 1, -1])
  assert.equal(changes.filter(c => c.use).length, 0)
  press(9)
  assert.deepEqual(actions, ['start'])
})

test('a driver can preload the accelerator for every new heat without firing, braking or boosting', () => {
  for (const [view, screen] of [
    ['solo'],
    ['solo', 'replaceSeries'],
    ['lobby'],
    ['results'],
    ['results', 'standings'],
    ['race', 'pause']
  ]) {
    const { doc, dialog, button, step, press, changes } = fixture()
    doc.body.dataset.view = view
    doc.items = [button('sprint', 0, 0)]
    if (screen) {
      dialog.dataset.screen = screen
      dialog.items = [button('continue', 0, 0)]
      dialog.open = true
    }
    step()
    press(7)
    press(0, 2, 3, 5, 6, 7)
    doc.body.dataset.view = 'race'
    dialog.open = false
    assert.deepEqual(step(), { ...idle, gas: true }, view + '/' + screen)
    assert.deepEqual(step(), { ...idle, gas: true })
    assert.equal(changes.filter(c => c.use).length, 0)
    press()
    assert.equal(press(0, 7).boost, true)
  }
})

test('preload never arms a stale trigger after focus loss or controller replacement', () => {
  for (const blur of [true, false]) {
    const { doc, step, press, devices } = fixture()
    doc.body.dataset.view = 'solo'
    step()
    press(7)
    if (blur) {
      doc.focused = false
      step()
      doc.focused = true
    } else {
      devices[0] = device('replacement')
      devices[0].set(7)
    }
    step()
    doc.body.dataset.view = 'race'
    assert.deepEqual(step(), idle)
    devices[0].set()
    step()
    devices[0].set(7)
    assert.deepEqual(step(), { ...idle, gas: true })
  }
})

test('reopening a confirmation defaults to keeping the race, including after a stale DOM focus', () => {
  for (const [screen, risky] of [
    ['pause', 'leave'],
    ['pause', 'restart'],
    ['exit', 'leave'],
    ['replaceSeries', 'replace']
  ]) {
    const { doc, dialog, button, step, press, actions } = fixture()
    doc.body.dataset.view = screen === 'replaceSeries' ? 'solo' : 'race'
    const keep = screen === 'replaceSeries' ? 'continue' : 'close'
    const safe = button(keep, 0, 0),
      danger = button(risky, 0, 60)
    dialog.items = [safe, danger]
    dialog.dataset.screen = screen
    dialog.open = true
    step()
    press(13)
    assert.equal(doc.activeElement, danger)
    press()
    press(1)
    press()
    assert.equal(dialog.open, false)
    dialog.open = true
    step()
    assert.equal(doc.activeElement, safe)
    press(0)
    assert.deepEqual(actions, [keep])
  }
})
