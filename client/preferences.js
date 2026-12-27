const options = {
  quality: { auto: 'Adaptive', speed: 'Performance', ultra: 'Maximum' },
  camera: { chase: 'Chase', close: 'Low', wide: 'Wide' },
  reducedMotion: { false: 'Full', true: 'Reduced' },
  vibration: { true: 'On', false: 'Off' },
  pairDrift: { false: 'Boost only', true: 'Boost + Drift' }
}
const labels = {
  quality: 'Graphics',
  camera: 'View',
  reducedMotion: 'Motion',
  vibration: 'Rumble',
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
    pairDrift: false
  })) {
    const value = data?.[key]
    settings[key] = typeof value === typeof fallback && Object.hasOwn(options[key], value) ? value : fallback
  }
  return settings
}

export function updatePreference(settings, key, value) {
  if (key === 'music' || key === 'effects') {
    if (!Number.isFinite(Number(value))) return false
    settings[key] = level(Number(value) / 100, settings[key])
  } else if (Object.hasOwn(options, key) && Object.hasOwn(options[key], value)) {
    settings[key] = typeof settings[key] === 'boolean' ? value === 'true' : value
  } else return false
  return true
}

// Apply the binding after merging touch, keyboard and gamepad commands.
// No timing, consumption, turn thresholds or other physics differ.
export function driveBindings(state, settings) {
  if (settings.pairDrift && state.boost && !state.drift) return { ...state, drift: true }
  return state
}

export function boostCaption(settings) {
  return settings.pairDrift ? 'Boost + Drift' : 'Boost'
}

export function preferencesPanel(values, muted, device, renderer) {
  const slider = (key, title) => {
    const number = Math.round(values[key] * 100)
    return `<label class="level-setting"><b>${title}</b><input id="mix-${key}" aria-label="${title}" type="range" min="0" max="100" step="1" value="${number}" data-setting="${key}" style="--level:${number}%"><output for="mix-${key}">${number}%</output></label>`
  }
  const selector = key => `<div class="select-setting" role="group" aria-label="${labels[key]}">
    <b>${labels[key]}</b><div>${Object.entries(options[key])
      .map(
        ([value, title]) =>
          `<button data-setting="${key}" value="${value}" aria-pressed="${String(values[key]) === value}">${title}</button>`
      )
      .join('')}</div></div>`
  return `<h2>Settings</h2><section class="race-settings">
    <h3>Sound <button data-act="sound" class="toggle-mix" aria-pressed="${muted}">${muted ? 'Muted · Unmute' : 'Mute all'}</button></h3>
    ${slider('music', 'Music')}${slider('effects', 'Effects')}
    <h3>Presentation <small>${device === 'webgpu' ? 'WebGPU' : 'WebGL 2'}${renderer === 'cpu' ? ' · Software' : ''}</small></h3>
    ${selector('quality')}${selector('camera')}${selector('reducedMotion')}
    <p>Reduced motion steadies the camera and disables speed blur. Maximum graphics can slow older devices.</p>
    <h3>Controls</h3>
    ${selector('pairDrift')}
    <p>Boost + Drift binds both actions to Boost. Hold through a bend and straighten for a burst. Drift still works on its own.</p>
    ${selector('vibration')}
    <p>Left stick or D-pad to steer. Hold RT to push, LT to brake. A boosts, X drifts and B or a bumper uses the pickup. Start opens the race menu.</p>
    <div class="setup-actions"><button data-act="defaults">Restore defaults</button><button data-act="close">Done</button></div>
  </section>`
}
