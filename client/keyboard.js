// https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
// https://developer.mozilla.org/en-US/docs/Web/API/Keyboard/getLayoutMap
// Race controls use physical positions. Navigation and replay shortcuts have
// their own input contexts. Arrow keys and Enter stay available as backups.
const defaults = Object.freeze({
  left: 'KeyA',
  right: 'KeyD',
  gas: 'KeyW',
  brake: 'KeyS',
  drift: 'Space',
  boost: 'Shift',
  use: 'KeyE',
  swap: 'KeyQ'
})
const names = {
  left: 'Steer left',
  right: 'Steer right',
  gas: 'Throttle',
  brake: 'Brake',
  drift: 'Drift',
  boost: 'Boost',
  use: 'Pickup',
  swap: 'Shiftgate'
}
const aliases = { left: '←', right: '→', gas: '↑', brake: '↓', use: 'Enter' }
const actions = Object.keys(defaults)
const allowed = code => typeof code === 'string' && /^(Key[A-Z]|Digit\d|Numpad\d|Space|Shift)$/.test(code)
const printable = key => typeof key === 'string' && /^[\p{L}\p{N}\p{P}\p{S}]$/u.test(key)
const shift = code => code === 'ShiftLeft' || code === 'ShiftRight'

// A corrupt entry can make a second action unreachable. Keep a complete
// profile or replace the whole keyboard section, preserving other settings.
export function keyboardPreferences(data) {
  const codes = actions.map(action => data?.keyboard?.[action])
  const valid = codes.every(allowed) && new Set(codes).size === actions.length
  const keyboard = valid ? Object.fromEntries(actions.map(k => [k, data.keyboard[k]])) : { ...defaults }
  const keyCaps = {}
  if (valid) {
    for (const code of codes) {
      const mark = data.keyCaps?.[code]
      if (printable(mark) && /^(Key|Digit)/.test(code)) keyCaps[code] = mark
    }
  }
  return { keyboard, keyCaps }
}

export function keyboardMap(profile) {
  const map = Object.assign(Object.create(null), {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'gas',
    ArrowDown: 'brake',
    Enter: 'use',
    NumpadEnter: 'use'
  })
  for (const action of actions) {
    const code = profile[action]
    if (code === 'Shift') map.ShiftLeft = map.ShiftRight = action
    else map[code] = action
  }
  return map
}

// A layout map lets the physical W position read Z on AZERTY. When the
// browser can't provide one, remember only keycaps explicitly assigned here.
let layout
export function detectLayout(changed) {
  const keyboard = navigator.keyboard
  if (!keyboard?.getLayoutMap) return
  const refresh = async () => {
    try {
      layout = await keyboard.getLayoutMap()
    } catch {
      // Embedded browsers may block layout access.
      layout = null
    }
    changed()
  }
  keyboard.addEventListener?.('layoutchange', refresh)
  refresh()
}

function label(code, caps) {
  if (code === 'Shift' || code === 'Space') return code
  if (code.startsWith('Numpad')) return 'Num ' + code.at(-1)
  const local = layout?.get(code)
  const char = printable(local) ? local : (caps?.[code] ?? code.at(-1))
  return printable(char.toUpperCase()) ? char.toUpperCase() : char
}

export function raceKeys(settings) {
  const keys = settings?.keyboard ?? defaults
  return Object.fromEntries(actions.map(k => [k, label(keys[k], settings?.keyCaps)]))
}

export function keyboardPanel() {
  return `<h2>Race keys</h2><section class="race-settings key-editor">
    <h3>Keyboard <small>Main · Alternate</small></h3>
    <div class="key-grid">${actions.map(k => `<button id="key-${k}" data-bind="${k}" aria-pressed="false" aria-describedby="key-feedback"><span>${names[k]}</span><kbd></kbd><small>${aliases[k] ?? ''}</small></button>`).join('')}</div>
    <p role="status" id="key-feedback"></p>
    <p>Use a letter, number, Space or Shift. Either Shift works. Arrows and Enter always work as alternates. Esc cancels a change.</p>
    <div class="setup-actions"><button id="key-reset">Reset keys</button><button data-act="settings">Back to settings</button></div>
  </section>`
}

export function editKeyboard(dialog, settings, save) {
  const editor = dialog.querySelector('.key-editor')
  const feedback = editor.querySelector('#key-feedback')
  const buttons = editor.querySelectorAll('[data-bind]')
  let active, conflict, heldShift
  function message(text) {
    feedback.textContent = text
    feedback.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function paint() {
    const keys = raceKeys(settings)
    for (const button of buttons) {
      button.querySelector('kbd').textContent = keys[button.dataset.bind]
      button.setAttribute('aria-pressed', String(button === active))
    }
  }
  function stop(text = 'Select an action to change its key.') {
    active = conflict = heldShift = null
    feedback.textContent = text
    paint()
  }
  function assign(code, key) {
    const action = active.dataset.bind
    const map = settings.keyboard
    const previous = map[action]
    const other = actions.find(k => k !== action && map[k] === code)
    if (other && conflict !== code) {
      conflict = code
      const keys = raceKeys(settings)
      message(`${keys[other]} controls ${names[other]}. Press it again to swap with ${keys[action]}.`)
      return
    }
    if (other) map[other] = previous
    else delete settings.keyCaps[previous]
    map[action] = code
    if (/^(Key|Digit)/.test(code) && printable(key)) settings.keyCaps[code] = key
    save()
    const keys = raceKeys(settings)
    stop(`${names[action]} · ${keys[action]}${other ? '   /   ' + names[other] + ' · ' + keys[other] : ''}`)
  }
  for (const button of buttons) {
    button.addEventListener('click', e => {
      e.stopPropagation()
      if (button === active) return stop()
      button.focus()
      active = button
      message('Press a key for ' + names[button.dataset.bind] + '. Esc cancels.')
      paint()
    })
    button.addEventListener('blur', () => {
      if (button === active) stop()
    })
    button.addEventListener('keydown', e => {
      if (e.repeat) {
        if (button === active || e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')
          e.preventDefault()
        return
      }
      if (active !== button) return
      heldShift = null
      if (e.code === 'Tab' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return stop()
      e.preventDefault()
      e.stopPropagation()
      if (e.code === 'Escape') return stop()
      // Wait for release so Shift+Tab still moves focus without rebinding.
      if (shift(e.code)) {
        heldShift = e.code
        return
      }
      if (e.shiftKey || !allowed(e.code)) {
        conflict = null
        message('Choose a single letter, number, Space or Shift.')
        return
      }
      assign(e.code, e.key)
    })
    button.addEventListener('keyup', e => {
      if (active === button && heldShift === e.code) {
        heldShift = null
        assign('Shift')
      }
    })
  }
  editor.querySelector('#key-reset').addEventListener('click', () => {
    Object.assign(settings, keyboardPreferences())
    save()
    stop('Default race keys restored.')
  })
  stop()
  buttons[0].focus({ preventScroll: true })
}
