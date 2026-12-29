// Standard physical positions, independent of the controller's button labels.
// https://www.w3.org/TR/gamepad/#dfn-standard-gamepad
// https://developer.mozilla.org/en-US/docs/Web/API/Navigator/getGamepads
// https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect
const A = 1 << 0,
  B = 1 << 1,
  X = 1 << 2,
  Y = 1 << 3,
  LB = 1 << 4,
  RB = 1 << 5
const LT = 1 << 6,
  RT = 1 << 7,
  START = 1 << 9
const UP = 1 << 12,
  DOWN = 1 << 13,
  LEFT = 1 << 14,
  RIGHT = 1 << 15
const ITEM = B | LB | RB
const DRIVE = A | X | LT | RT
const gridMenus = new Set([
  'lobby',
  'solo',
  'solo/replaceSeries',
  'results',
  'results/standings',
  'race/pause'
])
const confirmations = new Set(['pause', 'exit', 'replaceSeries', 'restore'])
const DEAD = 0.16
const STEER_STEP = 1000 / 30
const axis = n => (Number.isFinite(n) ? Math.min(1, Math.max(-1, n)) : 0)

function steering(x) {
  const t = Math.max(0, (Math.abs(x) - DEAD) / (1 - DEAD))
  return (Math.sign(x) * Math.round(t * (0.78 + 0.22 * t) * 64)) / 64 || 0
}

function buttons(pad, previous) {
  let mask = 0
  for (let i = 0; i < 16; i++) {
    const button = pad.buttons[i],
      bit = 1 << i
    const threshold = bit & (LT | RT) ? (previous & bit ? 0.16 : 0.26) : 0.5
    if (button?.pressed || button?.value >= threshold) mask |= bit
  }
  return mask
}

function direction(mask, x, y, previous) {
  const horizontal = !!(mask & RIGHT) - !!(mask & LEFT)
  const vertical = !!(mask & DOWN) - !!(mask & UP)
  if (horizontal || vertical) return horizontal || vertical * 2
  const threshold = previous ? 0.36 : 0.58
  if (Math.max(Math.abs(x), Math.abs(y)) < threshold) return 0
  return Math.abs(x) > Math.abs(y) ? Math.sign(x) : Math.sign(y) * 2
}

export { controls, initial, neighbor }

const selector = 'button,input,select,textarea,[tabindex="0"]'
function controls(root) {
  return [...root.querySelectorAll(selector)].filter(
    el =>
      !el.disabled &&
      !el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"],fieldset[disabled]') &&
      el.getClientRects().length &&
      el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false
  )
}

function key(el) {
  const d = el.dataset
  if (d.entrant) return d.entrant
  if (d.bay) return d.bay
  if (d.act)
    return (
      d.act + (el.classList.contains('val') ? '-value' : el.classList.contains('action') ? '-action' : '')
    )
  if (d.setting) return d.setting + '-' + el.value
  return el.id || d.power || d.track || d.color || el.name || el.getAttribute('aria-label')
}

// Favor controls aligned with the current row/column. Tiny center offsets
// between skewed menu buttons must not turn a vertical list into a diagonal.
function neighbor(items, from, direction) {
  // The power roster can scroll behind a fixed footer. Follow the full
  // grid, including rows that are hidden below the fold.
  if (from.dataset.power || from.dataset.act === 'close') {
    const roster = items.filter(el => el.dataset.power && !el.dataset.stock)
    if (roster.length > 1) {
      const reset = items.find(el => el.dataset.stock)
      const close = items.find(el => el.dataset.act === 'close')
      const cols = roster[0].offsetTop === roster[1].offsetTop ? 2 : 1
      if (from === reset) return direction < 0 ? roster[roster.length - cols] : undefined
      if (from === close) return direction === 2 || direction === -1 ? roster[cols - 1] : undefined
      const n = roster.indexOf(from)
      if (Math.abs(direction) === 1) {
        if (cols === 1 || n % cols === (direction > 0 ? cols - 1 : 0)) return
        return roster[n + direction]
      }
      return roster[n + Math.sign(direction) * cols] ?? (direction > 0 ? reset : close)
    }
  }
  // On small screens the clipped roster extends behind Start race. Follow
  // list order even when a hidden row shares the button's screen position.
  if (Math.abs(direction) === 2) {
    const rows = items.filter(item => item.dataset.entrant)
    const edit = rows.length && items.find(item => item.dataset.act === 'garage')
    if (edit && from === edit && direction > 0) return rows[0]
    if (from.dataset.entrant) {
      const next = rows[rows.indexOf(from) + Math.sign(direction)]
      if (next) return next
      if (edit && direction < 0) return edit
      return (
        items.find(item => item.dataset.act === (direction > 0 ? 'start' : 'copy')) ??
        (direction < 0 ? items.find(item => item.dataset.act === 'home') : undefined)
      )
    } else if (rows.length) {
      if (direction < 0 && from.dataset.act === 'start') return rows.at(-1)
      if (direction > 0 && from.dataset.act === 'copy') return edit || rows[0]
    }
  }
  const [start, size, side, span] =
    Math.abs(direction) === 1 ? ['left', 'width', 'top', 'height'] : ['top', 'height', 'left', 'width']
  const a = from.getBoundingClientRect()
  let best,
    score = Infinity
  for (const item of items) {
    const b = item.getBoundingClientRect()
    const ahead = Math.sign(direction) * (b[start] - a[start] + (b[size] - a[size]) / 2)
    if (ahead < Math.max(5, Math.min(a[size], b[size]) * 0.45)) continue
    const offset = Math.abs(b[side] - a[side] + (b[span] - a[span]) / 2)
    const gap = Math.max(0, offset - (a[span] + b[span]) / 2)
    const aligned = offset < Math.min(a[span], b[span]) / 2
    const distance = ahead + offset * 0.65 + gap * 3 + (!aligned && size === 'width' ? 180 : 0)
    if (distance < score) {
      best = item
      score = distance
    }
  }
  return best
}

function adjust(el, step) {
  if (el.type !== 'range' && el.tagName !== 'SELECT') return false
  const before = el.value
  if (el.type === 'range') {
    if (el.step === 'any') {
      const interval = (Number(el.max || 100) - Number(el.min || 0)) / 100
      el.valueAsNumber += interval * step
    } else if (step > 0) el.stepUp()
    else el.stepDown()
  } else {
    let i = el.selectedIndex + step
    while (el.options[i]?.disabled) i += step
    if (el.options[i]) el.selectedIndex = i
  }
  if (el.value !== before) {
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }
  return true
}

function initial(items, screen) {
  if (screen === 'multi') {
    const invite = items.find(el => el.matches('#join input:valid + button'))
    if (invite) return invite
  }
  const preferred = {
    home: '[data-act="solo"], [data-act="quick"]',
    solo: '[data-act="sprint"]',
    trained: '[data-act="training-exit"]',
    standings: '.action',
    replaceSeries: '[data-act="continue"]',
    restore: '.action[data-act="close"]',
    replay: '[data-film=toggle]',
    pause: '[data-act=close].action',
    garage: '.bay-part[aria-pressed="true"],.bay-tools [aria-pressed="true"]',
    multi: '[data-act="create"]',
    lobby: '[data-act="start"]',
    results: '[data-act="again"], [data-act="standings"], [data-act="restart"]',
    settings: 'input,select,button:not([data-act="close"])',
    keyboard: '[data-bind]',
    name: '#alias',
    help: '.book',
    exit: '.action[data-act="close"]'
  }
  return (
    items.find(el => el.matches(preferred[screen] || '[aria-pressed="true"]')) ??
    items.find(el => el.matches('#menu button:not(.back)')) ??
    items.find(el => el.matches('#menu button')) ??
    items[0]
  )
}

export function createGamepad({
  change = () => {},
  disconnected = () => {},
  watch = () => false,
  look = () => {},
  start = () => {},
  back = () => {},
  wake = () => {},
  vibration = () => false,
  navigator: nav = globalThis.navigator,
  document: doc = globalThis.document
} = {}) {
  let current,
    mode,
    previous = 0,
    blocked = 0,
    triggerReady = false,
    stickBlocked = false,
    stickUsed = false
  let steer = 0,
    drive = 0,
    sentSteer = 0,
    nextSteer = -Infinity
  let usingPad = false,
    cursor,
    lastDir = 0,
    repeatAt = 0,
    retryAt = 0,
    lastPoll = 0
  let feedback,
    nextPulse = 0,
    editing
  const memory = new Map(),
    known = new Map()

  function unmark() {
    if (editing) finishEntry(false)
    cursor?.removeAttribute('data-gamepad-focus')
    cursor = undefined
  }
  function otherInput() {
    usingPad = false
    // A held stick must not keep moving focus while someone starts typing.
    // Driving can still combine keyboard throttle with controller steering.
    if (mode !== 'race') {
      blocked |= previous
      stickBlocked ||= stickUsed
      lastDir = 0
    }
    unmark()
  }
  doc?.addEventListener('keydown', otherInput, true)
  doc?.addEventListener('pointerdown', otherInput, true)

  function focus(el) {
    if (!el) return
    unmark()
    cursor = el
    memory.set(mode, key(el))
    el.setAttribute('data-gamepad-focus', '')
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }

  // Private rooms must be joinable from a couch without a physical keyboard.
  // The five characters use the same unambiguous alphabet as server/rooms.js.
  function finishEntry(submit) {
    const { field, label, title, original } = editing
    editing = undefined
    label.textContent = title
    if (submit) field.form.requestSubmit()
    else field.value = original
  }

  function editCode(pressed, dir) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    if (!editing) {
      const field = cursor,
        label = field.labels[0]
      const original = field.value
      editing = { field, label, title: label.textContent, original, index: original.length % 5 }
      field.value = original.toUpperCase().padEnd(5, 'A')
      label.textContent = '↕ Letter   ↔ Move   A Join   B Back'
    } else if (pressed & (B | START)) return finishEntry(false)
    else if (pressed & A) return finishEntry(true)
    const { field, index } = editing
    if (Math.abs(dir) === 1) editing.index = (index + dir + 5) % 5
    else if (dir || pressed & (LB | RB)) {
      const step = dir ? -Math.sign(dir) : pressed & RB ? 8 : -8
      const next = (letters.indexOf(field.value[index]) + step + letters.length) % letters.length
      field.setRangeText(letters[next], index, index + 1)
    }
    field.setSelectionRange(editing.index, editing.index + 1)
  }

  function navigate(root, screen, dialog, pressed, dir) {
    if (editing && editing.field.isConnected) return editCode(pressed, dir)
    if (pressed & (B | START)) {
      if (dialog) {
        const close = dialog.querySelector('[data-act="close"]')
        if (close) close.click()
        else dialog.close()
      } else if (pressed & START) root.querySelector('[data-act="settings"]')?.click()
      else if (screen !== 'home') back()
      return
    }
    const items = controls(root)
    if (!items.length) return
    const saved = memory.get(mode)
    const active =
      (!confirmations.has(screen) || saved) &&
      items.includes(doc.activeElement) &&
      doc.activeElement.dataset.act !== 'close'
    const el = items.includes(cursor)
      ? cursor
      : active
        ? doc.activeElement
        : (saved && items.find(item => key(item) === saved)) || initial(items, screen)
    if (pressed & (LB | RB)) {
      const step = pressed & RB ? 1 : -1
      return focus(items[(items.indexOf(el) + step + items.length) % items.length])
    }
    if (el !== cursor) focus(el)
    if (pressed & A) {
      if (el.id === 'code') editCode(pressed, 0)
      else if (el.type === 'text') {
        if (el.value) el.form?.requestSubmit()
        else el.select()
      } else if (el.type !== 'range') el.click()
    } else if (dir) {
      if (Math.abs(dir) === 1 && adjust(el, dir)) return
      if (Math.abs(dir) === 2 && el.classList.contains('book')) {
        const top = el.scrollTop
        el.scrollTop += Math.sign(dir) * el.clientHeight * 0.55
        if (el.scrollTop !== top) return
      }
      focus(neighbor(items, el, dir))
    }
  }

  // A second pad can take over from an idle one. Newly exposed devices
  // start disarmed for any buttons already held when the browser saw them.
  function choose(time) {
    if (!nav?.getGamepads || time < retryAt) return
    let pads
    try {
      pads = nav.getGamepads()
    } catch {
      // Permissions Policy can deny access in an embedded page.
      retryAt = time + 2000
      return
    }
    let first, active, owner
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i]
      if (!pad?.connected || pad.mapping !== 'standard') {
        known.delete(i)
        continue
      }
      const same = current?.index === i && current.pad.id === pad.id
      const mask = buttons(pad, same ? previous : 0)
      const x = axis(pad.axes[0]),
        y = axis(pad.axes[1])
      const looking =
        doc.body.dataset.view === 'garage' &&
        Math.max(Math.abs(axis(pad.axes[2])), Math.abs(axis(pad.axes[3]))) > DEAD
      const busy = !!mask || looking || Math.max(Math.abs(x), Math.abs(y)) > DEAD
      const neutral = known.has(i) && known.get(i) === pad.id
      if (busy) known.delete(i)
      else known.set(i, pad.id)
      const entry = { pad, index: i, mask, x, y, busy, same, neutral }
      first ??= entry
      if (same) owner = entry
      if (busy) active ??= entry
    }
    return owner?.busy ? owner : (active ?? owner ?? first)
  }

  function stopVibration() {
    if (!feedback) return
    try {
      feedback.reset?.()?.catch?.(() => {})
    } catch {}
    feedback = undefined
    nextPulse = 0
  }

  function release(notify) {
    const held = steer || drive || sentSteer
    steer = drive = sentSteer = lastDir = 0
    nextSteer = -Infinity
    stopVibration()
    unmark()
    if (held && notify) change(false)
  }

  function clear() {
    release(false)
    current = mode = undefined
    known.clear()
    previous = blocked = 0
    triggerReady = false
    stickBlocked = stickUsed = usingPad = false
  }

  function poll(time = performance.now()) {
    const elapsed = Math.max(0, Math.min(time - lastPoll, 75)) / 1000
    lastPoll = time
    const next = doc && !doc.hidden && doc.hasFocus?.() !== false && choose(time)
    if (!next) {
      if (current) {
        const held = steer || drive || sentSteer
        clear()
        disconnected()
        if (held) change(false)
      }
      return
    }
    const { mask, x, y, same, neutral } = next
    const view = doc.body.dataset.training === 'done' ? 'trained' : doc.body.dataset.view
    const modal = doc.getElementById('modal')
    const dialog = modal?.open ? modal : null
    const screen = dialog ? dialog.dataset.screen : view
    const context = dialog ? view + '/' + screen : view
    const moved = Math.max(Math.abs(x), Math.abs(y)) > DEAD
    const switched = mode !== context || !same
    // A trigger held when a gamepad appears (or regains focus) must
    // return to neutral before it can carry through a start menu.
    triggerReady = !(mask & RT) || (same ? triggerReady : neutral)
    if (switched) {
      release(true)
      if (current && !same) disconnected()
      if ((context === 'multi' || context === 'lobby') && !mode?.startsWith(context + '/'))
        memory.delete(context)
      // Always reopen on Resume or Keep racing, even when the previous
      // selection was Leave, Restart, or an unsaved series replacement.
      if (dialog && confirmations.has(screen)) memory.delete(context)
      // An A press confirming Start must never boost, or confirm the next
      // dialog. The throttle trigger has no menu action, so it can pre-load.
      blocked = same ? previous : neutral ? 0 : mask
      if (same && triggerReady && gridMenus.has(mode) && context === 'race') blocked &= ~RT
      stickBlocked = same ? stickUsed : moved && !neutral
      if (!same) usingPad = false
      previous = 0
      mode = context
    }
    current = next
    const old = previous & ~blocked
    previous = mask
    blocked &= mask
    const held = mask & ~blocked
    const pressed = held & ~old
    stickUsed = moved
    if (!moved) stickBlocked = false
    const dx = stickBlocked ? 0 : x,
      dy = stickBlocked ? 0 : y

    const stickActive = mode === 'race' ? Math.abs(dx) > DEAD : Math.max(Math.abs(dx), Math.abs(dy)) > 0.55
    if (!usingPad && (pressed || (!same && mask) || stickActive)) {
      usingPad = true
      wake()
    }

    if (mode === 'race') {
      if (pressed & START) {
        release(true)
        start()
        // The start callback may call clearInputs(). Keep controller focus
        // in the new dialog, while blocking Start until its release.
        current = next
        previous = blocked = mask
        stickUsed = stickBlocked = moved
        usingPad = true
        return
      }
      // Once across the flag, the bumpers and D-pad select an onboard camera.
      if (pressed & (LB | RB | LEFT | RIGHT) && watch(pressed & (RB | RIGHT) ? 1 : -1)) return
      steer = held & (LEFT | RIGHT) ? !!(held & RIGHT) - !!(held & LEFT) : steering(dx)
      const changed = drive !== (held & DRIVE)
      drive = held & DRIVE
      const swap = !!(pressed & Y)
      const use = !!(pressed & ITEM) && !(old & ITEM)
      // Poll for local prediction every frame. A deliberate start or
      // reversal can borrow the next 30 Hz send, so a brief correction
      // reaches the server before the driver's thumb returns to centre.
      // Half a millisecond accommodates rounded animation timestamps.
      const edge = Math.abs(steer) >= 0.0625 && steer * sentSteer <= 0
      const due = time + 0.5 + (edge ? STEER_STEP : 0) >= nextSteer
      if (use || swap || changed || (steer !== sentSteer && (!steer || due))) {
        if (steer && steer !== sentSteer)
          nextSteer = Math.min(time + STEER_STEP * 2, Math.max(time, nextSteer) + STEER_STEP)
        sentSteer = steer
        change(use, swap)
      }
      return
    }

    if (mode === 'garage' && !switched) {
      const rx = steering(axis(next.pad.axes[2])),
        ry = steering(axis(next.pad.axes[3]))
      const zoom = Number(!!(held & RT)) - Number(!!(held & LT))
      if (rx || ry || zoom) look(rx * elapsed * 3.3, ry * elapsed * 2.7, Math.exp(zoom * elapsed * 1.09))
    }
    const dir = direction(held, dx, dy, lastDir)
    const action = pressed & (A | B | LB | RB | START)
    const step = dir && (dir !== lastDir || time >= repeatAt)
    const restore = usingPad && (switched || (cursor && !cursor.isConnected))
    if (action || step || restore) {
      navigate(dialog || doc, screen, dialog, action, step ? dir : 0)
      const range = cursor?.type === 'range'
      repeatAt = time + (dir !== lastDir || action ? 350 : range ? 75 : 145)
    }
    lastDir = dir
  }

  function mix(input) {
    if (!drive && !steer) return input
    const brake = input.brake || !!(drive & LT)
    return {
      ...input,
      steer: input.steer || steer,
      gas: !brake && (input.gas || !!(drive & RT)),
      brake,
      drift: input.drift || !!(drive & X),
      boost: input.boost || !!(drive & A)
    }
  }

  function rumble(strength = 0.5, duration = 90) {
    if (!usingPad || mode !== 'race' || doc.hidden) return
    const scale = vibration()
    if (!scale) return
    const amount = Math.max(0, axis(strength * Number(scale)))
    const ms = Math.max(0, Math.min(300, duration))
    const now = performance.now()
    if (!amount || !ms || now < nextPulse) return
    try {
      feedback = current.pad.vibrationActuator ?? current.pad.hapticActuators?.[0]
      if (!feedback) return
      nextPulse = now + 50
      const effect = feedback.playEffect
        ? feedback.playEffect('dual-rumble', {
            duration: ms,
            strongMagnitude: amount * 0.8,
            weakMagnitude: amount
          })
        : feedback.pulse?.(amount, ms)
      effect?.catch?.(() => {})
    } catch {
      // A device can disconnect between polling its state and the impact.
    }
  }

  return {
    poll,
    mix,
    // Heartbeats and key or touch changes can send the latest sample
    // between analog callbacks. Compare against that sample on the next
    // poll, even when steering has returned to its earlier value.
    inputSent() {
      sentSteer = steer
    },
    clear,
    rumble,
    get active() {
      return usingPad
    }
  }
}
