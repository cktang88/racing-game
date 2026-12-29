import { icon } from './icons.js'
import './lesson.css'

const phases = ['gas', 'steer', 'drift', 'release', 'boost']
const pedals = { gas: 'Gas', right: 'Stick →', left: 'Stick ←', drift: 'Drift', boost: 'Boost' }
const pad = { gas: 'RT', right: 'LS →', left: 'LS ←', drift: 'X', boost: 'A' }

// The input list follows the order of the manoeuvre. The last key is
// the new command, earlier ones are continuations of the previous step.
function prompt(state, touch, tap, paired) {
  const { step, direction, burst, releaseBoost } = state
  const drift = paired ? 'boost' : 'drift'
  switch (step) {
    case 'gas':
      return ['Hold the gas', 'Build speed for the first bend.', ['gas']]
    case 'steer':
      return [
        'Turn ' + direction,
        touch ? 'Hold Gas. On the left half, drag ' + direction + '.' : 'Stay on the gas and hold the turn.',
        ['gas', direction]
      ]
    case 'drift':
      return [
        'Hold Drift',
        touch ? 'Keep turning. Slide from Gas to Drift.' : 'Keep turning until the release cue.',
        [direction, drift]
      ]
    case 'release':
      if (burst) return ['Free boost!', 'Hold Gas. Stored boost stays intact.', ['gas']]
      return [
        'Release now',
        paired && tap
          ? 'Straighten up and tap Boost again.'
          : touch
            ? 'Release the stick. Slide back to Gas.'
            : 'Let go of the turn and the drift together.',
        [direction, drift],
        true
      ]
    case 'boost':
      if (releaseBoost)
        return ['Reset Boost', tap ? 'Tap Boost to switch it off.' : 'Let go of Boost.', ['boost'], true]
      return [
        tap ? 'Tap Boost' : 'Hold Boost',
        tap
          ? 'Tap once. Watch your stored boost % drop.'
          : touch
            ? 'Slide from Gas to Boost. Stored boost % drops.'
            : 'Hold for 1 second. Watch stored boost % drop.',
        ['boost']
      ]
    case 'done':
      return ['Drift mastered', 'Turn, hold Drift and release as the road straightens.', []]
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
    const { step, scale, direction, progress, retry, burst, releaseBoost } = state
    const touch = !controller && coarse.matches
    const bindings = controller ? pad : touch ? pedals : labels
    const paired = !!(input.boost && input.drift && (step === 'drift' || (step === 'release' && !burst)))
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
      current.retry !== retry
    ) {
      current = { step, bindings, burst, releaseBoost, tap, paired, direction, retry }
      document.body.dataset.training = step
      root.hidden = false
      actions.hidden = !done
      const [title, detail, commands, release] = prompt(state, touch, tap, paired)
      heading.textContent = title
      hint.textContent = retry || detail
      reward.hidden = step !== 'release' && !done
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
      clock.textContent = !scale ? 'Time held' : scale === 1 ? 'Real time' : 'Slow motion'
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
