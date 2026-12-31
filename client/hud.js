import { driftCoach, driftReward } from './drift-coach.js'
import { edgeMaterial, rampContact } from './edge-material.js'
import { looseSurface } from './loose-bed.js'
import { brakeIndicator } from './braking.js'
import { raceKeys } from './keyboard.js'
import { trackFor } from '../shared/track.js'
import { lapsFor, TUNE, driftBurst, topSpeed } from '../shared/tuning.js'
import { CARS } from '../shared/models.js'
import { ITEMS, POWERS } from '../shared/sim.js'
import { icon } from './icons.js'
import { instrumentIcons } from './pickups.js'
import { dial, revCounter } from './instruments.js'
import { ink } from './power-ink.js'
import { rearHUD } from './rear-hud.js'
import './hud.css'
import { ignition, instructions, itemCue, opportunity, powerCue, seconds, shiftCue, stripReadout } from './race-cues.js'
const pad = n => String(n).padStart(2, '0')

export function startSignal(ticks) {
  return ticks == null ? '' : ticks < 0 ? Math.ceil(-ticks / 60) : ticks < 46 ? 'GO!' : ''
}

function clock(time) {
  const hundredths = Math.floor(Math.max(0, time) * 100)
  return (
    Math.floor(hundredths / 6000) + ':' + pad(Math.floor(hundredths / 100) % 60) + '.' + pad(hundredths % 100)
  )
}

const edgeLabels = { timber: 'Fence', gravel: 'Rocks', earth: 'Bank', sand: 'Sand' }

// Use world X/Z in the SVG. Racing toward negative Z points straight up.
function mapSVG(track, size) {
  const { sample, length: LENGTH, cuts, box } = track
  const [left, top, right, bottom] = box
  const span = Math.max(right - left, bottom - top) + 106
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
      <path d="${forks}" stroke="var(--shortcut)" stroke-width="7"/>
    </g>
    <g fill="#fff" transform="translate(${flag.x - 37} ${flag.z - 22})">
      <path d="M0 0h25v24H0zM0 24h4v20H0z"/>
      <path fill="#17212a" d="M0 0h12v12H0zm12 12h13v12H12z"/>
    </g>
    <g stroke="#091831" stroke-width="5.5">
      ${'<circle r="16"/>'.repeat(size - 1)}
    </g>
    <g data-part="pointer" stroke-linejoin="round">
      <path d="M0-30 20 21 0 13-20 21Z" stroke="#051727" stroke-width="17"/>
      <path d="M0-30 20 21 0 13-20 21Z" fill="var(--race-red)" stroke="white" stroke-width="7"/>
    </g>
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

export function createHUD(root, sound, activate) {
  root.innerHTML = `<div class="race-hud">
    ${speedLines()}
    <i class="rh-flank" data-part="nearLeft" aria-hidden="true" hidden></i>
    <i class="rh-flank" data-part="nearRight" aria-hidden="true" hidden></i>
    <div class="rh-rank" aria-label="Position, lap and time">
      <span data-part="rank"></span><span class="rh-total" data-part="total"></span>
      <div class="rh-race">
        <div class="rh-lap">Lap <span data-part="lap"></span><span data-part="lapCount"></span></div>
        <div class="rh-clock" data-part="clock">
          <svg viewBox="0 0 20 20" aria-label="Elapsed time"><path d="M7 1h6M10 7v4l3 2M15 6l2-2"/><circle cx="10" cy="11" r="7"/></svg>
          <span data-part="time"></span>
        </div>
      </div>
    </div>
    <div data-part="item" class="rh-item" hidden>
      <span data-part="itemIcon"></span><div class="rh-item-copy"><span data-part="itemName" aria-live="polite" aria-atomic="true"></span><small data-part="instruction"></small></div><kbd data-part="itemKey">E</kbd>
    </div>
    <div class="rh-count" data-part="count"></div>
    <div class="rh-notice" aria-live="polite" aria-atomic="true"><span data-part="notice"></span></div>
    <div class="rh-left">
      <div data-part="split" class="rh-split" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 21h-5v-9H9l4 4-3 3L0 9l10-9 3 3-4 4h12Z"/></svg>
        <span data-part="route"></span><b data-part="distance"></b>
      </div>
      <div data-part="map"></div>
      <div class="rh-passive" data-part="passive">
        <b data-part="ability"></b>
        <div><span data-part="power"></span><small data-part="effect"></small></div>
        <i data-part="ready"></i>
      </div>
    </div>
    <div class="rh-right">
      <div class="rh-readout" data-part="readout" style="--threshold:${100 * driftBurst(TUNE.driftReady) / TUNE.driftMax}%">
        <div data-part="status" class="rh-status"></div>
        <span data-part="reward" hidden></span><small data-part="tank" hidden></small>
      </div>
      <div class="rh-speed">
        ${dial()}
        <div data-part="brakeCue" class="rh-braking" hidden></div>
        <b data-part="gear" aria-label="Gear"></b>
        <span data-part="speed"></span><small>km/h</small><em data-part="free" hidden></em>
        <em data-part="boostReady" hidden>Boost ready</em>
      </div>
      <div class="rh-meter" style="--ignite:${ignition}%"><div class="rh-bank"><div data-part="bar"></div></div></div>
      <div class="rh-boost"><kbd data-part="boostKey">Shift</kbd><b data-part="boostAction">Boost</b><span data-part="energy"></span></div>
    </div>
  </div>`

  const revs = revCounter()
  const brakes = brakeIndicator()
  const coach = driftCoach()
  const touch = root.ownerDocument.getElementById('touch')
  const ui = Object.fromEntries(Array.from(root.querySelectorAll('[data-part]'), el => [el.dataset.part, el]))
  let dots, current
  let mapTime = -1, gaugeTick = null
  const hud = root.querySelector('.race-hud')
  const rear = rearHUD(hud)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const trait = powerCue()
  let icons
  // One large target where the power is already shown. Ordinary passive
  // traits never intercept a touch meant for steering or the pause button.
  const switcher = ui.passive
  function fireGate() {
    if (power === 'swap' && switcher.getAttribute('aria-disabled') === 'false') activate?.()
  }
  switcher.addEventListener('pointerdown', e => {
    if (power !== 'swap' || e.button !== 0) return
    e.preventDefault()
    fireGate()
  })
  switcher.addEventListener('click', e => {
    if (!e.detail) fireGate()
  })
  switcher.addEventListener('keydown', e => {
    if (power === 'swap' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter')) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) fireGate()
    }
  })
  let hideNotice,
    power,
    item,
    scanned,
    caught,
    announced = 0,
    priority = 0
  let strike,
    grindSide = 0,
    grindStart = 0,
    lastPower = -Infinity,
    waveTime,
    waveHits
  const touchMode = matchMedia('(pointer: coarse)')
  let keys = raceKeys()
  let controllerHints = false,
    tapHint = false
  function set(el, value) {
    // Reuse the text node for changing digits. Clearing a label must
    // still remove its node so :empty restores the other race cues.
    const text = el.firstChild
    const next = String(value)
    if ((text?.data ?? '') === next) return false
    if (text && next) text.data = next
    else el.textContent = next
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

  function updateMap(race, me, refresh) {
    const { sample, length: LENGTH } = current
    const approaching =
      me.route || me.finish
        ? null
        : current.cuts.find(c => {
            const d = current.gap(c.start - me.s)
            return d > 0 && d < 114
          })
    const hidden = !approaching
    if (ui.split.hidden !== hidden) ui.split.hidden = hidden
    if (approaching) {
      const d = Math.ceil(current.gap(approaching.start - me.s) / 5) * 5
      const turn = approaching.side > 0 ? 'right' : 'left'
      if (ui.route.textContent !== approaching.name)
        ui.split.setAttribute('aria-label', approaching.name + ', turn ' + turn)
      ui.split.classList.toggle('rh-turn-right', approaching.side > 0)
      set(ui.route, approaching.name)
      set(ui.distance, d + ' m')
    }
    // The 30 Hz map advances by about half a CSS pixel between samples.
    // Keep turn cues, the dashboard and nearby cars at full refresh rate.
    const frame = Math.floor(race.time * 30)
    if (!refresh || mapTime === frame) return
    mapTime = frame
    const lap = me.finish != null ? 1 : Math.max(0, (me.s % LENGTH) / LENGTH)
    ui.course.setAttribute('stroke-dasharray', lap + ' 1')
    let i = 0
    for (const car of race.cars) {
      if (car.id === me.id) continue
      const dot = dots[i++]
      const p = sample(car.finish != null ? 0 : car.s, car.x, car.route)
      if (dot.getAttribute('fill') !== car.color) dot.setAttribute('fill', car.color)
      dot.setAttribute('cx', p.x)
      dot.setAttribute('cy', p.z)
    }
    const p = sample(me.finish != null ? 0 : me.s, me.x, me.route)
    ui.pointer.setAttribute('transform', `translate(${p.x} ${p.z}) rotate(${(p.heading * 180) / Math.PI})`)
  }

  function update(race, me, ticks, controller = false, remaining = Infinity, frame, gas = false, driftRequested = false, pose = null) {
    if (controllerHints !== controller) {
      controllerHints = controller
      hud.classList.toggle('rh-pad', controller)
      keyboard(keys)
    }
    if (current?.id !== race.track || dots.length !== race.cars.length - 1) {
      current = trackFor(race.track)
      icons ??= instrumentIcons()
      mapTime = -1
      gaugeTick = null
      hud.style.setProperty('--shortcut', current.id === 'nami' ? '#ff99d1' : '#b0fa66')
      set(ui.total, '/' + race.cars.length)
      ui.map.innerHTML = mapSVG(current, race.cars.length)
      ui.course = ui.map.querySelector('[data-part=course]')
      ui.pointer = ui.map.querySelector('[data-part=pointer]')
      dots = ui.map.querySelectorAll('circle')
    }
    if (hud.hidden) hud.hidden = false
    if (set(ui.rank, me.rank)) pulse(ui.rank, 1.12)
    const laps = lapsFor(current, race)
    set(ui.lapCount, '/' + laps)
    set(ui.lap, Math.min(laps, 1 + Math.floor(Math.max(0, me.s) / current.length)))
    const limit = me.finish == null && remaining <= 30 && ticks > 0
    ui.clock.classList.toggle('rh-limit', limit)
    // On software WebGL a solo frame may be in flight for several
    // physics updates. Sample the gauges with that frame and keep all
    // controls, deadlines, warnings and item cues live between pictures.
    const refresh = pose == null || pose !== gaugeTick || me.finish != null
    gaugeTick = pose
    if (refresh || limit) set(ui.time, limit ? Math.ceil(remaining) + ' s' : clock(me.finish ?? race.time))
    const count = startSignal(ticks)
    if (set(ui.count, count) && count) {
      ui.count.classList.toggle('rh-go', count === 'GO!')
      pulse(ui.count, 1.28, 320)
    }
    if (touchMode.matches) {
      const opening = ticks != null && ticks < 5 * 60 && me.finish == null
      touch?.toggleAttribute('data-steer-guide', opening && !controller)
    }

    // Rapid use and re-collection can leave the same item on two
    // consecutive snapshots. Re-arm its catch even when the id matches.
    if (item !== me.item || caught) {
      caught = false
      item = me.item
      scanned = undefined
      touch?.toggleAttribute('data-loaded', !!item)
      ui.item.hidden = !item
      if (item) {
        const image = icons(item)
        ui.itemIcon.replaceChildren(image)
        set(ui.itemName, ITEMS[item].name)
        ui.item.style.setProperty('--item', ITEMS[item].color)
        touch?.style.setProperty('--item', ITEMS[item].color)
        touch?.style.setProperty('--token', `url('${image.src}')`)
        pulse(ui.itemIcon, 1.32, 360)
        pulse(ui.itemKey, 1.35, 340)
      }
    }
    if (item && scanned !== Math.floor(race.time * 10)) {
      scanned = Math.floor(race.time * 10)
      const target = opportunity(me, race, current)
      ui.item.classList.toggle('rh-aim', !!target)
      set(ui.instruction, target || instructions[item])
    }
    if (power !== me.power) {
      power = me.power
      ui.passive.style.setProperty('--signature', ink[power] || 'var(--race-cyan)')
      ui.ability.innerHTML = icon(POWERS[power] ? power : 'tune')
      if (power === 'swap') {
        switcher.tabIndex = 0
        switcher.setAttribute('role', 'button')
        switcher.setAttribute('aria-label', 'Activate Shiftgate')
      } else {
        for (const k of ['role', 'tabindex', 'aria-label', 'aria-disabled']) switcher.removeAttribute(k)
      }
      set(ui.power, POWERS[power]?.name || 'Power')
    }
    const gate = power === 'swap'
    const key = controller ? 'Y' : touchMode.matches ? 'Tap' : keys.swap
    const ability = gate ? shiftCue(race, me, current, key) : trait.update(me, race.time, !count)
    if (gate) {
      const enabled = ability.active && !me.gate
      if (switcher.getAttribute('aria-disabled') !== String(!enabled))
        switcher.setAttribute('aria-disabled', String(!enabled))
      set(ui.power, enabled ? 'Swap now' : 'Shiftgate')
    }
    ui.passive.classList.toggle('rh-active', ability.active)
    set(ui.effect, ability.label)
    ui.ready.style.transform = 'scaleX(' + ability.fraction + ')'
    if (ability.cue) {
      pulse(ui.passive, 1.12, 310)
      sound?.('passive')
      if (race.time - lastPower > 10) {
        message(ability.notice, ui.power.textContent, null, 2)
        lastPower = race.time
      }
    }

    const free = me.turbo > 1e-6
    if (ui.free.hidden === free) {
      ui.free.hidden = !free
      hud.classList.toggle('rh-free', free)
    }
    const charge = me.onPad && me.padCharge
    ui.free.classList.toggle('rh-strip', !!charge)
    if (charge) {
      const limited = me.v >= topSpeed(CARS[me.model] || CARS.pack) - 0.3
      set(ui.free, stripReadout(limited ? 0 : charge * TUNE.padKick, charge * TUNE.pad) || 'Boost strip')
      ui.free.style.setProperty('--charge', charge)
    } else if (free) set(ui.free, 'Free boost ' + seconds(me.turbo))
    const low = !free && !me.boosting && me.boost < ignition
    const ready = ticks > 0 && me.finish == null && !free && !me.boosting && !me.hit && !me.braking && me.boost >= ignition
    if (ui.boostReady.hidden === ready) {
      ui.boostReady.hidden = !ready
      hud.classList.toggle('rh-armed', ready)
      touch?.toggleAttribute('data-armed', ready)
      if (ready) pulse(ui.boostReady, 1.16, 280)
    }
    hud.classList.toggle('rh-low', low)
    if (refresh) revs.update(me, race.time, ui)
    const warning = count ? 0 : brakes.update(current, me, race.time)
    if (ui.brakeCue.hidden === !!warning) ui.brakeCue.hidden = !warning
    if (warning) {
      const urgent = Math.abs(warning) === 2
      set(ui.brakeCue, urgent ? 'Brake' : 'Bend')
      ui.brakeCue.classList.toggle('rh-brake-now', urgent)
      ui.brakeCue.classList.toggle('rh-left-bend', warning < 0)
    }
    hud.classList.toggle('rh-boosting', me.boosting)
    if (refresh) {
      set(ui.speed, Math.round(me.v * 3.6))
      set(ui.energy, Math.floor(me.boost) + '%')
      ui.bar.style.transform = 'scaleX(' + me.boost / 100 + ')'
    }

    const stored = me.drifting ? driftBurst(me.driftTime) : 0
    const slide = !me.drifting
      ? ''
      : me.driftTime < TUNE.driftReady
        ? 'Drifting'
        : stored >= TUNE.driftMax
          ? 'Max drift'
          : 'Drift ready'
    const coaching = driftRequested && !me.drifting && ticks > 0
      ? me.braking ? 'Ease off brake' : me.v < TUNE.driftSpeed ? 'Reach 60 km/h' : 'Turn into bend'
      : ''
    // Tint the speedometer even when a drift gauge or a hit takes the
    // message slot. Gravel has its own penalty outside the muddy patches.
    const racing = ticks > 0 && !count && me.finish == null
    const rough = racing && me.rough && me.power !== 'trail' && !me.grind
    hud.classList.toggle('rh-rough', !!rough)
    const bed = rough && me.muddy ? looseSurface(me, current) ?? current.surface : 'gravel'
    const terrain = bed === 'beach' || bed === 'arena' ? 'sand' : bed
    const surface = rough ? terrain + ' · slowing' : me.muddy && me.power === 'trail' ? 'Full grip' : ''
    const usualStatus = me.phase
      ? 'Phase ' + seconds(me.phase)
      : me.oil
        ? 'Oil slick'
        : me.hit
          ? 'Hit!'
          : me.crash
            ? 'Impact'
            : me.air
              ? 'Airborne'
              : slide || coaching || surface
                ? slide || coaching || surface
                : me.shield
                  ? 'Shield ' + seconds(me.shield)
                  : low
                    ? 'Ready at ' + ignition + '%'
                    : me.drafting || me.wake > 1
                      ? 'Slipstream · charging'
                      : ''
    // Only physics knows whether this is a speed penalty. Short ramp
    // rubs and a glancing impact can also leave railTime running.
    // A hard glance may be over before the next network snapshot.
    // Keep its direction readable briefly, unless a new drift has started.
    if (strike && (race.time - strike.time > 0.55 || race.time < strike.time - 0.1 || me.drifting)) strike = null
    // A glance only needs the penalty. A sustained grind needs a way
    // out. Physics clears grind the instant the driver steers away.
    const grind = racing ? me.grind || 0 : 0
    if (grind !== grindSide || race.time < grindStart) {
      grindSide = grind
      grindStart = race.time
    }
    if (grind) strike = null
    const contact = grind || strike?.side
    const wall = contact && racing ? (contact < 0 ? 'left' : 'right') : ''
    if (wall) {
      if (hud.dataset.wall !== wall) hud.dataset.wall = wall
    } else if (hud.hasAttribute('data-wall')) hud.removeAttribute('data-wall')
    const stuck = grind && race.time - grindStart >= 0.28
    let status = usualStatus
    if (stuck) status = grind < 0 ? 'Steer right' : 'Steer left'
    else if (wall) {
      const at = Number.isFinite(strike?.s) ? strike : me
      const label = rampContact(current, at, contact) ? 'Ramp' : edgeLabels[edgeMaterial(current, at, contact)]
      status = (label ?? 'Wall') + ' · speed loss'
    }
    ui.status.classList.toggle('rh-danger', !!(me.hit || me.crash || (me.muddy && me.power !== 'trail') || me.oil))
    ui.status.classList.toggle('rh-surface', !!rough && status === surface)
    const showSlide = slide && status === slide
    const tip = ticks > 0 && coach.update(current, me, race.time) && !driftRequested && !wall && !count &&
      !me.phase && !me.oil && !me.muddy && !rough && Math.abs(warning) !== 2
    const live = !!showSlide && !count && ticks > 0 && me.finish == null && !me.railTime
    ui.readout.classList.toggle('rh-wall', !!wall)
    ui.readout.classList.toggle('rh-sliding', live)
    ui.readout.classList.toggle('rh-drift-tip', !!tip)
    ui.readout.classList.toggle('rh-violet', live && stored >= TUNE.driftMax * 0.52)
    ui.readout.classList.toggle('rh-capped', live && stored >= TUNE.driftMax)
    if (ui.reward.hidden === live) ui.reward.hidden = ui.tank.hidden = !live
    if (live) {
      set(ui.reward, driftReward(me))
      set(ui.tank, 'Boost left ' + Math.floor(me.boost) + '%')
      ui.readout.style.setProperty('--charge', stored / TUNE.driftMax)
    }
    ui.status.classList.toggle('rh-slide', !!showSlide)
    ui.status.classList.toggle('rh-charged', !!showSlide && me.driftTime >= TUNE.driftReady)
    if (showSlide && ui.status.textContent !== slide) pulse(ui.status, 0.92)
    ui.status.classList.toggle('rh-max', status === 'Max drift')
    if (showSlide) ui.status.style.setProperty('--charge', stored / TUNE.driftMax)
    // Use the existing status window while the grid is stationary.
    const cue =
      !gas
        ? controller
          ? 'Hold RT for speed'
          : touchMode.matches ? 'Hold Gas to go' : keys.gas.length > 1
            ? `Hold ${keys.gas} to go`
            : `Hold ${keys.gas} for speed`
        : tapHint
          ? 'Tap Boost once'
          : controller
            ? 'Turn + hold X'
            : touchMode.matches
              ? 'Turn + Drift'
              : `Turn + ${keys.drift}`
    const driftKey = controller ? 'X' : touchMode.matches ? 'Drift' : keys.drift
    const prompt = touchMode.matches && !controller ? 'Turn + hold Drift' : 'Hold ' + driftKey + ' to drift'
    set(ui.status, ticks != null && ticks < 0 ? cue : tip ? prompt : status)
    rear.update(race, me, current, frame)
    updateMap(race, me, refresh)
  }

  function message(text, source, color, weight = 1) {
    // Keep a hit visible through a Bullseye reward or a drift on the
    // same frame. Never queue stale notifications.
    const now = performance.now()
    if (text && weight < priority && now - announced < 690) return
    priority = weight
    announced = now
    clearTimeout(hideNotice)
    ui.notice.textContent = ''
    ui.notice.style.setProperty('--notice', color || 'var(--race-cyan)')
    if (text) {
      if (source) {
        const title = document.createElement('b')
        title.textContent = source
        ui.notice.append(title)
      }
      const result = document.createElement('strong')
      result.textContent = text
      ui.notice.append(result)
      pulse(ui.notice, 0.87)
      hideNotice = setTimeout(() => {
        ui.notice.textContent = ''
      }, 1320)
    }
  }

  function action(event, rival, attacker) {
    if (event.type === 'impact' && event.source === 'rail') {
      if (!rival && event.side && event.strength >= 0.6) strike = event
      return
    }
    if (event.type === 'pickup') {
      caught = true
      const swap = itemCue(event)
      if (swap) message(swap.text, swap.source, swap.color, swap.priority)
      return
    }
    if (event.type === 'power') {
      trait.award(event)
      pulse(ui.passive, 1.12, 310)
    }
    // An area pulse can connect with several cars on one server tick.
    // A block on the same tick must not obscure a confirmed hit.
    const pulseHit = rival && event.item === 'pulse' && event.type === 'hit'
    if (pulseHit) {
      waveHits = waveTime === event.time ? waveHits + 1 : 1
      waveTime = event.time
    }
    const details = itemCue(event, rival, pulseHit ? waveHits : 1, attacker)
    if (details) message(details.text, details.source, details.color, details.priority)
  }

  function reset() {
    hud.hidden = true
    message('')
    power = item = undefined
    trait.reset()
    strike = null
    grindSide = grindStart = 0
    waveTime = lastPower = -Infinity
    waveHits = 0
    caught = false
    ui.free.hidden = true
    ui.boostReady.hidden = true
    touch?.removeAttribute('data-armed')
    touch?.removeAttribute('data-steer-guide')
    mapTime = -1
    gaugeTick = null
    revs.reset()
    brakes.reset()
    coach.reset()
    ui.reward.hidden = ui.tank.hidden = true
    hud.removeAttribute('data-wall')
    hud.classList.remove('rh-rough')
    ui.status.classList.remove('rh-surface')
    ui.readout.classList.remove('rh-sliding', 'rh-violet', 'rh-capped', 'rh-drift-tip', 'rh-wall')
    ui.brakeCue.hidden = true
    rear.reset()
    touch?.removeAttribute('data-loaded')
    ui.item.hidden = true
    set(ui.count, '')
    set(ui.status, '')
    hud.classList.remove('rh-armed', 'rh-boosting', 'rh-low', 'rh-free')
  }
  reset()
  function boostLabel(caption, toggle = false, held = false) {
    tapHint = toggle && !held
    set(ui.boostAction, held ? 'Boost held' : caption)
    const boost = touch?.querySelector('.boost')
    if (!boost) return
    set(boost.querySelector('span'), caption)
    boost.toggleAttribute('data-paired', caption.includes('+'))
    if (toggle) boost.setAttribute('aria-pressed', String(held))
    else boost.removeAttribute('aria-pressed')
  }
  function keyboard(labels = raceKeys()) {
    keys = labels
    set(ui.itemKey, controllerHints ? 'B' : keys.use)
    set(ui.boostKey, controllerHints ? 'A' : keys.boost)
  }
  return { update, message, reset, boostLabel, action, keyboard }
}
