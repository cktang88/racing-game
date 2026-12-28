import { gearbox, motorType, specs } from './drive-audio.js'

// The motor sound and the instruments use the same gear ratios, shift delays
// and slip model. The dash also works if the audio context is muted or locked.
export function revCounter() {
  const state = { gear: 0, lastShift: -10 }
  let previous,
    lastTime = -1,
    level = -1
  function reset() {
    previous = undefined
    level = lastTime = -1
  }
  function update(car, time, display) {
    const type = motorType(car)
    const fresh = previous !== type || time < lastTime || time - lastTime > 0.5
    if (fresh) state.lastShift = -10
    previous = type
    lastTime = time
    const spec = specs[type]
    const rate = gearbox(car, spec, state, time, fresh)
    const gear = type === 'hover' ? 'H' : type === 'volt' ? 'D' : String(1 + state.gear)
    if (gear !== display.gear.textContent) display.gear.textContent = gear
    // The display covers idle to redline. It can update in steps smaller
    // than a screen pixel without rewriting the SVG on every tick.
    const next = Math.round(Math.min(1, Math.max(0, rate)) * 500)
    if (level === next) return
    level = next
    display.sweep.setAttribute('stroke-dashoffset', 500 - next)
    display.tick.setAttribute('transform', 'rotate(' + (-112 + 0.416 * next) + ')')
  }
  return { update, reset }
}

// An open dial leaves the lower quadrant for the boost cells. The endpoint
// of the bright band and the marker refer to exactly the same rotation.
export function dial() {
  let marks = ''
  for (let i = 0; i <= 40; i++) {
    const major = i % 5 === 0
    const angle = (-112 + 5.2 * i).toFixed(1)
    marks += `<path d="M0 -94v${major ? 7 : 3.5}" transform="rotate(${angle})" stroke="${i >= 35 ? '#ff6941' : '#fff'}" stroke-width="${major ? 2.3 : 1.2}"/>`
  }
  const arc = 'M-76.03 30.72A82 82 0 1 1 81.55 8.57'
  return `<svg viewBox="-100 -100 200 145" class="rh-dial" aria-hidden="true">
    <g fill="none">
      ${marks}
      <path d="${arc}" stroke="#001426" stroke-width="11" opacity=".7"/>
      <path d="${arc}" stroke="#e4f5ff" stroke-width="6" opacity=".3"/>
      <path d="${arc}" pathLength="500" stroke="#ff4b27" stroke-width="6" stroke-dasharray="0 437 63"/>
      <path d="${arc}" pathLength="500" stroke="currentColor" data-part="sweep" stroke-width="5" stroke-dasharray="500" stroke-dashoffset="500"/>
    </g>
    <g data-part="tick" transform="rotate(-112)">
      <path d="M-3.8 -96H3.8L1.6 -70L0 -66L-1.6 -70Z" fill="#ff4728" stroke="#340e08" stroke-width=".9"/>
      <path d="M-2.1 -94H2.1V-82H-2.1Z" fill="white"/>
    </g>
  </svg>`
}

// A full-lap projection cannot separate cars only metres apart. Indicate
// rivals beside either rear quarter in the same road frame as contacts.
// 1 = left, 2 = right. Cars ahead are already visible in the chase camera.
export function blindSides(cars, me, track) {
  if (me.phase || me.finish != null || me.v < 8) return 0
  let sides = 0
  for (const car of cars) {
    if (car.id === me.id || car.phase || car.finish != null || car.route !== me.route) continue
    if (Math.abs(car.lift - me.lift) >= 1.17) continue
    const dx = car.x - me.x
    if (Math.abs(dx) < 1.2 || Math.abs(dx) > 6) continue
    let ds = track.gap(car.s - me.s)
    if (me.route) ds *= track.sample(Math.min(me.s, car.s), 0, me.route).rate
    if (ds < -6 || ds > 1.5) continue
    sides |= dx < 0 ? 1 : 2
  }
  return sides
}
