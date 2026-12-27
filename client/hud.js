import { trackFor } from '../shared/track.js'
import { GRID, ITEMS, LAPS, POWERS } from '../shared/sim.js'
import { icon } from './icons.js'
import './hud.css'

import { itemIcon } from './pickups.js'
const instruction = {
  bolt: 'Lock on',
  mine: 'Trap behind',
  shield: 'Block · 4 s',
  turbo: 'Boost · 1.6 s',
  volley: 'Triple shot',
  pulse: 'Repel · 16 m',
  slick: 'Spill behind',
  hop: 'Jump + boost',
  siphon: 'Steal boost',
  phase: 'Ghost · 2.7 s',
  wave: 'Fire back',
  cell: '+42 boost'
}
const pad = n => String(n).padStart(2, '0')

function clock(time) {
  const hundredths = Math.floor(Math.max(0, time) * 100)
  return (
    Math.floor(hundredths / 6000) + ':' + pad(Math.floor(hundredths / 100) % 60) + '.' + pad(hundredths % 100)
  )
}

// Use world X/Z in the SVG. Racing toward negative Z points straight up.
function mapSVG(track) {
  const { sample, length: LENGTH, cuts, box } = track
  const [left, top, right, bottom] = box
  const span = Math.max(right - left, bottom - top) + 92
  const view = [(left + right - span) / 2, (top + bottom - span) / 2, span, span].join(' ')
  const flag = sample(0)
  const forks = cuts
    .map(c => {
      const points = []
      for (let s = c.start; s <= c.end; s += 2) {
        const p = sample(s, 0, c.route)
        points.push(Math.round(p.x) + ' ' + Math.round(p.z))
      }
      return 'M' + points.join('L')
    })
    .join('')
  let route = ''
  for (let s = 0; s < LENGTH; s += 8) {
    const { x, z } = sample(s)
    route += (s ? 'L' : 'M') + Math.round(x) + ' ' + Math.round(z)
  }
  return `<svg class="rh-route" viewBox="${view}" aria-label="Circuit map">
    <g fill="none" stroke-linejoin="round">
      <path d="${route}Z" stroke="#101724" stroke-opacity=".7" stroke-width="22"/>
      <path d="${route}Z" stroke="#fff" stroke-opacity=".94" stroke-width="11"/>
      <path data-part="course" d="${route}Z" stroke="var(--race-red)" stroke-width="11" pathLength="1"/>
      <path d="${forks}" stroke="#112334" stroke-width="12"/>
      <path d="${forks}" stroke="${track.id === 'nami' ? '#ff77c6' : '#bdff63'}" stroke-width="7"/>
    </g>
    <g fill="#fff" transform="translate(${flag.x - 37} ${flag.z - 22})">
      <path d="M0 0h25v24H0zM0 24h4v20H0z"/>
      <path fill="#17212a" d="M0 0h12v12H0zm12 12h13v12H12z"/>
    </g>
    <g stroke="#141821" stroke-width="4">
      ${'<circle r="11"/>'.repeat(GRID - 1)}
    </g>
    <path data-part="pointer" fill="var(--race-red)" stroke="white" stroke-width="6" stroke-linejoin="round" d="M0-26 17 18 0 11-17 18Z"/>
  </svg>`
}

// Streaks live in two animated layers. Leave the road ahead unobstructed.
function speedLines() {
  let strokes = ''
  for (let i = 0; i < 32; i++) {
    const angle = (i * 360) / 32
    const edge = 50 / Math.max(Math.abs(Math.cos((i * Math.PI) / 16)), Math.abs(Math.sin((i * Math.PI) / 16)))
    const length = 6 + 8 * Math.abs(Math.sin(i * 37))
    strokes += `<path transform="rotate(${angle})" d="M${edge - length} 0L${edge + 6} -.24v.48z"/>`
  }
  return `<svg class="rh-lines" aria-hidden="true" viewBox="-50 -50 100 100" preserveAspectRatio="none">
    <g>${strokes}</g><g>${strokes}</g>
  </svg>`
}

export function createHUD(root) {
  root.innerHTML = `<div class="race-hud">
    ${speedLines()}
    <div class="rh-rank">
      <span data-part="rank"></span><span class="rh-total">/${GRID}</span>
      <div class="rh-race">
        <div class="rh-lap">Lap <span data-part="lap"></span><span>/${LAPS}</span></div>
        <div class="rh-clock">
          <svg viewBox="0 0 20 20" aria-label="Elapsed time"><path d="M7 1h6M10 7v4l3 2M15 6l2-2"/><circle cx="10" cy="11" r="7"/></svg>
          <span data-part="time"></span>
        </div>
      </div>
    </div>
    <div data-part="item" class="rh-item" hidden>
      <span data-part="itemIcon"></span><div class="rh-item-copy"><span data-part="itemName"></span><small data-part="instruction"></small></div><kbd data-part="itemKey">E</kbd>
    </div>
    <div class="rh-count" data-part="count"></div>
    <div class="rh-notice" aria-live="polite"><span data-part="notice"></span></div>
    <div class="rh-left">
      <div data-part="split" class="rh-split" hidden></div>
      <div data-part="map"></div>
      <div class="rh-passive" data-part="passive"></div>
    </div>
    <div class="rh-right">
      <div data-part="status" class="rh-status"></div>
      <div class="rh-speed"><span data-part="speed"></span>km/h</div>
      <div class="rh-meter"><div data-part="bar"></div></div>
      <div class="rh-boost"><kbd data-part="boostKey">Shift</kbd>Boost<span data-part="energy"></span></div>
    </div>
  </div>`

  const ui = Object.fromEntries(Array.from(root.querySelectorAll('[data-part]'), el => [el.dataset.part, el]))
  let dots, current
  const hud = root.querySelector('.race-hud')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let hideNotice, power, item
  let controllerHints = false
  function set(el, value) {
    if (el.textContent === String(value)) return false
    el.textContent = value
    return true
  }
  function pulse(el, scale, duration = 230) {
    if (!reducedMotion.matches && document.body.dataset.motion !== 'reduced') {
      el.animate(
        [
          { transform: 'scale(' + scale + ')', opacity: 0.5 },
          { transform: 'scale(1)', opacity: 1 }
        ],
        {
          duration,
          easing: 'cubic-bezier(.15,.8,.3,1)'
        }
      )
    }
  }

  function updateMap(race, me) {
    const { sample, length: LENGTH } = current
    const approaching =
      me.route || me.finish
        ? null
        : current.cuts.find(c => {
            const d = current.gap(c.start - me.s)
            return d > 0 && d < 114
          })
    ui.split.hidden = !approaching
    if (approaching) {
      const d = Math.ceil(current.gap(approaching.start - me.s) / 5) * 5
      const arrow = approaching.side < 0 ? '↰' : '↱'
      set(ui.split, arrow + '  ' + approaching.name + '  ' + d + ' m')
    }
    const lap = me.finish != null ? 1 : Math.max(0, (me.s % LENGTH) / LENGTH)
    ui.course.setAttribute('stroke-dasharray', lap + ' 1')
    let i = 0
    for (const car of race.cars) {
      if (car.id === me.id) continue
      const dot = dots[i++]
      const p = sample(car.finish != null ? 0 : car.s, car.x, car.route)
      dot.setAttribute('fill', car.color)
      dot.setAttribute('cx', p.x)
      dot.setAttribute('cy', p.z)
    }
    const p = sample(me.finish != null ? 0 : me.s, me.x, me.route)
    ui.pointer.setAttribute('transform', `translate(${p.x} ${p.z}) rotate(${(p.heading * 180) / Math.PI})`)
  }

  function update(race, me, ticks, controller = false) {
    if (controllerHints !== controller) {
      controllerHints = controller
      set(ui.itemKey, controller ? 'B' : 'E')
      set(ui.boostKey, controller ? 'A' : 'Shift')
    }
    if (current?.id !== race.track) {
      current = trackFor(race.track)
      ui.map.innerHTML = mapSVG(current)
      ui.course = ui.map.querySelector('[data-part=course]')
      ui.pointer = ui.map.querySelector('[data-part=pointer]')
      dots = ui.map.querySelectorAll('circle')
    }
    if (hud.hidden) hud.hidden = false
    if (set(ui.rank, me.rank)) pulse(ui.rank, 1.18)
    set(ui.lap, Math.min(LAPS, 1 + Math.floor(Math.max(0, me.s) / current.length)))
    set(ui.time, clock(me.finish ?? race.time))
    const count = ticks == null ? '' : ticks < 0 ? Math.ceil(-ticks / 60) : ticks < 46 ? 'GO!' : ''
    if (set(ui.count, count) && count) {
      ui.count.classList.toggle('rh-go', count === 'GO!')
      pulse(ui.count, 1.52, 390)
    }

    if (item !== me.item) {
      item = me.item
      ui.item.hidden = !item
      if (item) {
        ui.itemIcon.innerHTML = itemIcon(item)
        set(ui.itemName, ITEMS[item].name)
        set(ui.instruction, instruction[item])
        ui.item.style.setProperty('--item', ITEMS[item].color)
        pulse(ui.item, 1.25)
      }
    }
    if (power !== me.power) {
      power = me.power
      ui.passive.innerHTML = icon(power) + POWERS[power].name
    }
    ui.passive.classList.toggle('rh-active', me.active)
    hud.classList.toggle('rh-boosting', me.boosting)
    set(ui.speed, Math.round(me.v * 3.6))
    set(ui.energy, Math.round(me.boost) + '%')
    ui.bar.style.transform = 'scaleX(' + me.boost / 100 + ')'

    const status = me.phase
      ? 'Phase ' + me.phase.toFixed(1) + 's'
      : me.oil
        ? 'Oil slick'
        : me.hit
          ? 'Hit!'
          : me.crash
            ? 'Impact'
            : me.muddy
              ? current.surface === 'water'
                ? 'Aquaplane'
                : current.surface
              : me.air
                ? 'Airborne'
                : me.drifting
                  ? me.driftTime >= 0.35
                    ? 'Drift charged'
                    : 'Drifting'
                  : me.shield
                    ? 'Shield ' + me.shield.toFixed(1) + 's'
                    : me.turbo
                      ? 'Turbo'
                      : me.drafting || me.wake > 1
                        ? 'Slipstream'
                        : ''
    ui.status.classList.toggle('rh-danger', !!(me.hit || me.crash || me.muddy || me.oil))
    set(ui.status, status)
    updateMap(race, me)
  }

  function message(text) {
    clearTimeout(hideNotice)
    set(ui.notice, text)
    if (text) {
      pulse(ui.notice, 0.85)
      hideNotice = setTimeout(() => set(ui.notice, ''), 1250)
    }
  }

  function reset() {
    hud.hidden = true
    message('')
    power = item = undefined
    ui.item.hidden = true
    set(ui.count, '')
    set(ui.status, '')
    hud.classList.remove('rh-boosting')
  }
  reset()
  return { update, message, reset }
}
