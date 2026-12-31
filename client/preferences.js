import { keyboardPreferences } from './keyboard.js'

const buildId = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'local'

const options = {
  quality: { auto: 'Adaptive', speed: 'Performance', ultra: 'Maximum' },
  camera: { chase: 'Chase', close: 'Low', wide: 'Wide' },
  reducedMotion: { false: 'Full', true: 'Reduced' },
  vibration: { true: 'On', false: 'Off' },
  stats: { false: 'Off', true: 'On' },
  autoGas: { false: 'Off', true: 'On' },
  pairDrift: { false: 'Boost only', true: 'Hold both', tap: 'Tap both' }
}
const labels = {
  quality: 'Graphics',
  camera: 'View',
  reducedMotion: 'Motion',
  vibration: 'Rumble',
  stats: 'Show stats',
  autoGas: 'Auto-accelerate',
  pairDrift: 'Boost input'
}
const level = (n, initial) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : initial)

export function preferences(raw, calm = false) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {}
  const settings = { music: level(data?.music, 0.85), effects: level(data?.effects, 0.88) }
  for (const [key, fallback] of Object.entries({
    quality: 'auto',
    camera: 'chase',
    reducedMotion: calm,
    vibration: true,
    stats: false,
    autoGas: false,
    pairDrift: false
  })) {
    const value = data?.[key]
    settings[key] = typeof value === typeof fallback && Object.hasOwn(options[key], value) ? value : fallback
  }
  settings.tapBoost = settings.pairDrift && data?.tapBoost === true
  return Object.assign(settings, keyboardPreferences(data))
}

export function savePreferences(files, settings, key) {
  // A slider change should not roll back a keyboard edit in another tab.
  // Keyboard legends and paired controls are each one logical selection.
  const name = 'turbolido.settings'
  const next = key ? preferences(files.read(name), settings.reducedMotion) : settings
  if (key) {
    next[key] = settings[key]
    if (key === 'keyboard') next.keyCaps = settings.keyCaps
    if (key === 'pairDrift') next.tapBoost = settings.tapBoost
  }
  return files.write(name, JSON.stringify(next))
}

export function updatePreference(settings, key, value) {
  if (key === 'music' || key === 'effects') {
    if (!Number.isFinite(Number(value))) return false
    settings[key] = level(Number(value) / 100, settings[key])
  } else if (Object.hasOwn(options, key) && Object.hasOwn(options[key], value)) {
    if (key === 'pairDrift') {
      settings.tapBoost = value === 'tap'
      settings.pairDrift = settings.tapBoost || value === 'true'
    } else settings[key] = typeof settings[key] === 'boolean' ? value === 'true' : value
  } else return false
  return true
}

// Apply the binding after merging touch, keyboard and gamepad commands.
// No timing, consumption, turn thresholds or other physics differ.
export function driveBindings(state, settings) {
  if (settings.pairDrift && state.boost && !state.drift) return { ...state, drift: true }
  return state
}

// Hold the gas unless the driver brakes. The caller says when the driver is
// at the wheel, so a menu, a pause or another window still lets the car coast.
export function autoGas(state, settings, driving) {
  return settings.autoGas && driving && !state.brake && !state.gas ? { ...state, gas: true } : state
}

// Read the merged buttons before applying Pair Drift. A held key, a
// second finger or repeated prediction and network polls are one press.
export function boostControl(settings, changed) {
  let held = false,
    pressed = false

  function set(value) {
    if (value === held) return
    held = value
    changed(held)
  }
  // A canceled pointer or disconnected controller may still share
  // the button with a held key. Wait for release before accepting a tap.
  function clear(keepPressed = false) {
    const latched = held
    if (!keepPressed) pressed = false
    set(false)
    return latched
  }
  function read(state) {
    if (!settings.tapBoost) return driveBindings(state, settings)
    if (state.boost && !pressed) set(!held)
    pressed = state.boost
    // Braking suspends both paired actions. An independent drift input
    // remains available and the driver's next tap can cancel while braking.
    return driveBindings({ ...state, boost: held && !state.brake }, settings)
  }
  return { read, clear }
}

export function boostCaption(settings) {
  return settings.pairDrift ? 'Boost + Drift' : 'Boost'
}

export function graphicsLabel(device, adapter, name) {
  if (!device) return 'Starting graphics…'
  return (device === 'webgpu' ? 'WebGPU' : 'WebGL 2') + (adapter === 'cpu' ? ' · Software' : name ? ' · ' + name : '')
}

export function preferencesPanel(values, muted, device, adapter, recent, name, reason) {
  const escape = text => text.replace(/[&<>"]/g, c => '&#' + c.charCodeAt() + ';')
  const rate = recent
    ? `<p class="race-rate">Last drive · ${options.quality[recent.quality]} · <b>${recent.fps < 1 ? '&lt;1' : Math.round(recent.fps)} FPS</b></p>`
    : ''
  const slider = (key, title) => {
    const number = Math.round(values[key] * 100)
    return `<label class="level-setting"><b>${title}</b><input id="mix-${key}" aria-label="${title}" type="range" min="0" max="100" step="1" value="${number}" data-setting="${key}" style="--level:${number}%"><output for="mix-${key}">${number}%</output></label>`
  }
  const selected = key => (key === 'pairDrift' && values.tapBoost ? 'tap' : String(values[key]))
  const selector = key => `<div class="select-setting" role="group" aria-label="${labels[key]}">
    <b>${labels[key]}</b><div>${Object.entries(options[key])
      .map(
        ([value, title]) =>
          `<button data-setting="${key}" value="${value}" aria-pressed="${selected(key) === value}">${title}</button>`
      )
      .join('')}</div></div>`
  return `<h2>Settings <small class="build-id">Build ${buildId}</small></h2><section class="race-settings">
    <h3>Sound <button data-act="sound" class="toggle-mix" aria-pressed="${muted}">${muted ? 'Muted · Unmute' : 'Mute all'}</button></h3>
    ${slider('music', 'Music')}${slider('effects', 'Effects')}
    <h3>Presentation <small id="graphics-label">${escape(graphicsLabel(device, adapter, name))}</small></h3>
    ${selector('quality')}${rate}${selector('camera')}${selector('reducedMotion')}${selector('stats')}
    ${device === 'webgl' && reason ? `<p>Using WebGL. ${escape(reason)}.</p>` : ''}
    <p>Reduced motion steadies the camera and disables speed blur. Maximum graphics can slow older devices.</p>
    <h3>Controls <button class="toggle-mix" data-act="keyboard">Edit race keys</button></h3>
    ${selector('autoGas')}
    <p>Auto-accelerate holds the gas for you. Brake to slow down.</p>
    ${selector('pairDrift')}
    <p>Choose <b>Hold both</b> for Boost + Drift on one button. Turn to charge boost. Straighten for a burst.</p>
    <p>With <b>Tap both</b>, tap Boost once to hold both actions. Tap again to release. Braking pauses them. The race menu releases them.</p>
    ${selector('vibration')}
    <p>Left stick or D-pad to steer. Hold RT to push, LT to brake. A boosts, X drifts and B or a bumper uses the pickup. Start opens the race menu.</p>
    <p>Guest music, edited to loop. <b>Blue Wave Theory</b>: 900 Turbo, Attack of the Aguaviva (CC BY 3.0). <b>Matthew Pablo</b>: Enchanted Festival, Blackmoor Colossus (CC BY 3.0). <b>Kevin MacLeod</b> (incompetech.com): Fiddles McGinty, Future Gladiator (CC BY 4.0).</p>
    <div class="setup-actions"><button data-act="defaults">Restore defaults</button><button data-act="close">Done</button></div>
  </section>`
}
