import { icon } from './icons.js'
import './lesson.css'

const phases = ['gas', 'boost', 'steer', 'drift', 'release']
const pedals = {
  brake: 'Brake',
  gas: 'Gas',
  right: 'Stick →',
  left: 'Stick ←',
  drift: 'Drift',
  boost: 'Boost'
}
const pad = { brake: 'LT', gas: 'RT', right: 'LS →', left: 'LS ←', drift: 'X', boost: 'A' }

// The input list follows the order of the manoeuvre. The last key is
// the new command, earlier ones are continuations of the previous step.
function prompt(state, touch, tap, paired, input, bindings) {
  const { step, direction, burst, releaseBoost } = state
  const drift = paired ? 'boost' : 'drift'
  switch (step) {
    case 'gas':
      return ['Hold Gas', 'Keep accelerating. The lesson waits for each new control.', ['gas']]
    case 'boost':
      if (releaseBoost && input.boost)
        return [
          tap ? 'Tap again' : 'Release Boost',
          tap
            ? 'Switch Boost off, then hold Gas.'
            : touch
              ? 'Slide your thumb back to Gas.'
              : 'Let go of Boost. Keep holding Gas.',
          ['boost'],
          true
        ]
      if (releaseBoost) return ['Hold Gas', 'Keep accelerating to the right turn.', ['gas']]
      return [
        tap ? 'Tap Boost' : 'Hold Boost',
        tap
          ? 'Tap once to spend stored boost. Watch the % drop.'
          : touch
            ? 'Slide from Gas to Boost. Hold until the orange cue.'
            : 'Keep holding Gas. Add Boost until the release cue.',
        ['boost']
      ]
    case 'steer':
      return [
        'Turn right',
        touch ? 'Hold Gas. Drag right with your left thumb.' : 'Hold Gas and steer right together.',
        ['gas', direction]
      ]
    case 'drift':
      return [
        paired ? 'Keep turning' : 'Hold Drift',
        paired
          ? 'Keep steering right until the orange cue.'
          : touch
            ? 'Hold the stick right. Slide from Gas to Drift.'
            : 'Keep steering right. Hold ' + bindings[drift] + ' until the orange cue.',
        [direction, drift]
      ]
    case 'release':
      if (burst) return ['Free boost!', 'Hold Gas to use the burst. Your stored % stays intact.', ['gas']]
      return [
        'Release both',
        paired && tap
          ? 'Stop steering. Tap Boost again.'
          : touch
            ? 'Lift your left thumb. Slide from Drift back to Gas.'
            : 'Let go of ' + bindings[direction] + ' and ' + bindings[drift] + '. Keep holding Gas.',
        [direction, drift],
        true
      ]
    case 'done':
      return ['Drift mastered', 'A clean drift gives you a free burst without spending stored boost.', []]
  }
}

export function createLessonOverlay() {
  const coarse = matchMedia('(pointer: coarse)')
  const root = document.createElement('section')
  root.id = 'lesson'
  root.hidden = true
  root.innerHTML = `
    <div class="lesson-head">
      <span>Drift school</span><b></b>
      <div class="lesson-steps" aria-hidden="true">${'<i></i>'.repeat(phases.length)}</div>
      <span class="lesson-clock">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 1h6M10 7v4l3 2M15 6l2-2"/><circle cx="10" cy="11" r="7"/></svg>
        <span></span>
      </span>
    </div>
    <div class="lesson-content">
      <h2 role="status"></h2><div class="lesson-keys"></div>
      <p aria-live="polite"></p><strong class="lesson-reward" hidden></strong>
    </div>
    <div class="lesson-actions" hidden>
      <button data-act="training-again">${icon('replay')} Try again</button>
      <button data-act="training-exit">Done ${icon('go')}</button>
    </div>`
  document.getElementById('hud').append(root)
  const find = selector => root.querySelector(selector)
  const meter = root.querySelectorAll('.lesson-steps i')
  const clock = find('.lesson-clock span')
  const keys = find('.lesson-keys')
  const serial = find('.lesson-head b')
  const actions = find('.lesson-actions')
  const heading = find('h2')
  const hint = find('p')
  const reward = find('.lesson-reward')
  let current,
    previousScale,
    controls = []

  function resetControls() {
    for (const { button } of controls) button?.removeAttribute('data-coach')
    controls = []
  }

  function update(state, labels, controller, input = {}, tap = false) {
    const { step, scale, direction, progress, burst, releaseBoost } = state
    const touch = !controller && coarse.matches
    const bindings = controller ? pad : touch ? pedals : labels
    const paired = !!(input.boost && input.drift && (step === 'drift' || (step === 'release' && !burst)))
    const lifting = releaseBoost && !!input.boost
    const brake = !!input.brake
    const done = step === 'done'
    const index = phases.indexOf(step)
    if (
      !current ||
      current.step !== step ||
      current.bindings !== bindings ||
      current.burst !== burst ||
      current.releaseBoost !== releaseBoost ||
      current.tap !== tap ||
      current.paired !== paired ||
      current.direction !== direction ||
      current.lifting !== lifting ||
      current.brake !== brake
    ) {
      current = { step, bindings, burst, releaseBoost, tap, paired, direction, lifting, brake }
      document.body.dataset.training = step
      root.hidden = false
      actions.hidden = !done
      const [title, detail, commands, release] =
        brake && !done
          ? ['Release Brake', 'Let go of the brake to continue.', ['brake'], true]
          : prompt(state, touch, tap, paired, input, bindings)
      heading.textContent = title
      hint.textContent = detail
      reward.hidden = !burst && !done
      serial.textContent = done ? 'Complete' : '0' + (index + 1) + ' / 05'
      root.toggleAttribute('data-release', !!release)
      root.toggleAttribute('data-burst', burst)
      root.toggleAttribute('data-pad', controller)
      root.toggleAttribute('data-touch', touch)
      for (const [i, bar] of meter.entries())
        bar.dataset.state = done || i < index ? 'past' : i === index ? 'now' : 'next'
      resetControls()
      keys.replaceChildren()
      for (const command of commands) {
        const key = document.createElement('kbd')
        key.textContent = bindings[command]
        const button = touch
          ? document.querySelector('#touch .' + (command === direction ? 'stick' : command))
          : null
        controls.push({ command, key, button, release })
        keys.append(key)
      }
    }
    if (!reward.hidden && state.reward !== current.reward) {
      current.reward = state.reward
      reward.textContent = '+' + state.reward.toFixed(2) + ' s free boost'
    }
    if (done) return
    if (scale !== previousScale) {
      previousScale = scale
      clock.textContent = !scale ? 'Waiting for input' : scale === 1 ? 'Real time' : 'Slow motion'
      root.toggleAttribute('data-slow', scale < 1)
    }
    const amount = Math.round(progress * 100) / 100
    if (current.progress !== amount) {
      current.progress = amount
      meter[index].style.setProperty('--fill', amount)
    }
    for (const cue of controls) {
      const { command, key, button, release } = cue
      const held =
        command !== direction
          ? input[command]
          : release
            ? Math.abs(input.steer) >= 0.1
            : (direction === 'right' ? input.steer : -input.steer) >= 0.24
      const mode = release ? (held ? 'lift' : 'ok') : held ? 'ok' : 'press'
      if (mode === cue.mode) continue
      cue.mode = mode
      key.dataset.cue = mode
      if (button) button.dataset.coach = mode
    }
  }

  function hide() {
    if (root.hidden) return
    resetControls()
    root.hidden = true
    delete document.body.dataset.training
    current = previousScale = null
  }
  return { update, hide }
}
