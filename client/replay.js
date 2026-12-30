import { icon } from './icons.js'
import { raceTime } from './records.js'
import {
  approach,
  nextCut,
  replayCuts,
  drivingState,
  liveCut,
  replayDriver,
  driverStep
} from './replay-cuts.js'
import { POWERS } from '../shared/powers.js'
import { ITEMS } from '../shared/items.js'
import { lapsFor } from '../shared/tuning.js'
import { trackFor } from '../shared/track.js'
import './replay.css'

const button = (act, label, glyph = act) =>
  `<button data-film="${act}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`
const rates = [1, 2, 0.5]
const layout = `
  <div class="film-head">
    <button data-act="close" title="Back to results (Esc)">${icon('back')} Results</button>
    <h2 id="modal-title">Replay</h2>
    <span class="film-lap"></span>
  </div>
  <div class="film-subject">
    ${button('prev', 'Previous driver (A)')}
    <div class="film-driver"><b></b><div><strong></strong><small></small></div></div>
    ${button('next', 'Next driver (D)')}
  </div>
  <div class="film-telemetry">
    <div><small></small><b>0</b><em>km/h</em></div>
    <div class="film-energy"><i></i><span></span></div>
    <small class="film-item"></small>
  </div>
  <div class="film-deck">
    <div class="film-scene">
      <div><span></span><strong></strong></div>
      <button data-film="other" title="Switch to the other driver (V)">${icon('swap')} <span></span></button>
      <button data-film="course" title="Next trackside highlight (T)" aria-label="Next trackside highlight (T)">
        <span>Trackside</span>
      </button>
    </div>
    <div class="film-track">
      <div class="film-ticks" aria-hidden="true"></div>
      <input type="range" step="any" aria-label="Replay time">
    </div>
    <div class="film-controls">
      <div>
        ${button('earlier', 'Previous highlight (J)')}
        ${button('toggle', 'Pause (Space)', 'pause')}
        ${button('later', 'Next highlight (L)')}
        <button data-film="rate" title="Change playback speed (R)" aria-label="Playback speed">1×</button>
      </div>
      <div class="film-circuit"></div>
      <div class="film-clock"><b></b><span></span></div>
    </div>
  </div>`

function label(el, text) {
  if (el.textContent !== text) el.textContent = text
}

const sounds = {
  block: 'parry',
  hit: 'impact',
  pickup: 'pickup',
  jump: 'jump',
  power: 'trait',
  gateCross: 'gateCross',
  pad: 'pad',
  drift: 'drift',
  finish: 'finish'
}

// No input is ever sent and no race result can be altered by the transport.
// Audio and transient effects run only while crossing events in order.
export function openReplay(dialog, film, me, world, audio, onClose, showCourse = true) {
  const race = film.race
  const track = trackFor(race.track)
  const laps = lapsFor(track, race)
  const field = [...race.cars]
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  let choice = field.find(c => c.id === me),
    car,
    cuts,
    scenes,
    selected,
    subject,
    moving = true,
    rate = 0,
    time = film.start
  let dirty = true,
    jump = true,
    dragging = false,
    pointerTime,
    skipped = -Infinity
  dialog.dataset.screen = 'replay'
  dialog.setAttribute('aria-labelledby', 'modal-title')
  dialog.innerHTML = layout
  const get = selector => dialog.querySelector(selector)
  const ctrl = name => get('[data-film="' + name + '"]')
  const scrub = get('input')
  const buttons = {
    prev: ctrl('prev'),
    next: ctrl('next'),
    earlier: ctrl('earlier'),
    later: ctrl('later'),
    other: ctrl('other'),
    course: ctrl('course'),
    toggle: ctrl('toggle'),
    rate: ctrl('rate')
  }
  const title = get('.film-scene strong')
  const scene = get('.film-scene span')
  const other = buttons.other.querySelector('span')
  const driver = get('.film-driver strong')
  const rank = get('.film-driver b')
  const trait = get('.film-driver small')
  const lap = get('.film-lap')
  const pace = get('.film-telemetry b')
  const state = get('.film-telemetry small')
  const charge = get('.film-energy i')
  const tank = get('.film-energy span')
  const weapon = get('.film-item')
  const clock = get('.film-clock b')
  const ticksLayer = get('.film-ticks')
  get('.film-circuit').textContent = track.name
  get('.film-clock span').textContent = ' / ' + raceTime(film.end, 1)
  scrub.min = film.start
  scrub.max = film.end
  const percent = t => ((t - film.start) / (film.end - film.start)) * 100 + '%'
  function tick(t, css, until) {
    const mark = document.createElement('i')
    mark.className = css
    mark.style.left = percent(t)
    if (until) mark.style.width = percent(film.start + until - t)
    ticksLayer.append(mark)
  }
  function keepFocus(first, second) {
    if (document.activeElement === first || document.activeElement === second)
      buttons.toggle.focus({ preventScroll: true })
  }
  function follow(c, pinned) {
    car = c
    driver.textContent = car.name
    get('.film-driver').style.setProperty('--paint', car.color)
    trait.textContent = POWERS[car.power].name
    const marks = replayCuts(film, car.id, pinned, showCourse && car.id === me)
    cuts = marks.cuts
    scenes = cuts.filter(e => e.type === 'course')
    if (!scenes.length) keepFocus(buttons.course)
    buttons.course.hidden = !scenes.length
    ticksLayer.replaceChildren()
    for (const e of cuts) {
      tick(e.time, e.type === 'course' ? 'film-course' : e.weight >= 7 ? 'film-pass' : 'film-moment')
    }
    for (const e of marks.laps) tick(e.time, 'film-split')
    for (const gap of film.gaps) tick(gap.from, 'film-gap', gap.to)
    if (!cuts.length) keepFocus(buttons.earlier, buttons.later)
    buttons.earlier.disabled = buttons.later.disabled = !cuts.length
    selected = null
    jump = dirty = true
  }
  function focus() {
    const target = replayDriver(field, choice, time)
    if (target !== car) follow(target)
  }
  function instruments() {
    const alone = driverStep(field, car, time, 1) === car
    if (buttons.next.disabled !== alone) {
      if (alone) keepFocus(buttons.prev, buttons.next)
      buttons.prev.disabled = buttons.next.disabled = alone
    }
    const out = car.finish == null && time >= film.end
    const text = raceTime(time, 1)
    label(clock, text)
    if (!dragging) scrub.value = time
    scrub.setAttribute('aria-valuetext', text)
    ticksLayer.style.setProperty('--played', percent(time))
    label(lap, 'Lap ' + Math.min(laps, 1 + Math.floor(Math.max(0, car.s) / track.length)) + ' / ' + laps)
    label(rank, 'P' + car.rank)
    label(pace, String(Math.round(car.v * 3.6)))
    label(state, out ? 'DNF' : drivingState(car))
    label(
      weapon,
      car.finish != null ? raceTime(car.finish) : !out && car.item ? 'Held · ' + ITEMS[car.item].name : ''
    )
    trait.classList.toggle('lit', car.active)
    charge.style.transform = 'scaleX(' + Math.max(0, car.boost / 100) + ')'
    label(tank, 'Boost ' + Math.round(car.boost) + '%')
    const cue = !out && liveCut(cuts, time, selected)
    const next = !cue && cuts.find(e => e.time > time + 0.035)
    const missing = !selected && time - skipped >= 0 && time - skipped < 1.25
    subject = cue?.other && !missing ? field.find(c => c.id === cue.other) : null
    if (subject && replayDriver(field, subject, time) !== subject) subject = null
    if (buttons.other.hidden !== !subject) {
      if (!subject) keepFocus(buttons.other)
      buttons.other.hidden = !subject
    }
    if (subject) label(other, subject.name)
    label(scene, missing ? 'Replay' : cue ? raceTime(cue.time, 1) : next ? 'Up next' : 'Replay')
    label(
      title,
      missing
        ? 'Connection gap skipped'
        : cue
          ? cue.text
          : next
            ? raceTime(next.time, 1) + ' · ' + next.text
            : out
              ? 'Time expired'
              : car.finish != null
                ? 'Finish line'
                : 'On board'
    )
  }
  function seek(to) {
    const target = Math.max(film.start, Math.min(film.end, to))
    // Compare consecutive pointer positions, never the snapped time at
    // the far edge of a gap. A slow drag would otherwise alternate ends.
    const previous = dragging ? pointerTime : time
    pointerTime = target
    time = film.read(target, target < previous).time
    focus()
    skipped = Math.abs(time - target) > 0.001 ? time : -Infinity
    selected = null
    dirty = jump = true
    instruments()
  }
  function play(value) {
    if (value && time >= film.end) seek(film.start)
    if (moving === value) return
    moving = value
    if (!moving) audio.stop()
    const toggle = buttons.toggle
    toggle.innerHTML = icon(moving ? 'pause' : 'play')
    toggle.title = (moving ? 'Pause' : 'Play') + ' (Space)'
    toggle.setAttribute('aria-label', toggle.title)
  }
  function control(action) {
    if (buttons[action]?.disabled) return
    switch (action) {
      case 'prev':
      case 'next':
        choice = driverStep(field, car, time, action === 'prev' ? -1 : 1)
        focus()
        break
      case 'other':
        if (subject) {
          const cue = liveCut(cuts, time, selected)
          choice = subject
          follow(subject, cue.source)
          selected = cuts.find(e => e.source === cue.source)
        }
        break
      case 'earlier':
      case 'course':
      case 'later': {
        const entries = action === 'course' ? scenes : cuts
        const mark = nextCut(entries, time, action === 'earlier' ? -1 : 1, selected)
        if (mark) {
          choice = car
          const gap = film.gaps.findLast(g => g.to <= mark.time && g.to > mark.time - approach)
          seek(gap ? gap.to : mark.time - approach)
          selected = mark
          instruments()
          play(true)
        }
        break
      }
      case 'toggle':
        // End and Space can both arrive before the renderer gets to
        // pause the final frame. Restart on that first press as well.
        play(!moving || time >= film.end)
        break
      case 'rate':
        rate = (rate + 1) % rates.length
        buttons.rate.textContent = rates[rate] + '×'
        buttons.rate.setAttribute('aria-label', 'Playback speed ' + buttons.rate.textContent)
        break
    }
    instruments()
  }
  function effects(e) {
    if (e.type === 'pass') return
    const who = race.cars.find(c => c.id === e.car)
    if (!who) return
    if (e.type === 'impact' || e.type === 'scrape') {
      if (Math.abs(track.gap(e.s - car.s)) > 175) return
      world.impact(e, who, who === car)
      if (who === car) audio.impact(e, track)
    } else {
      world.event(e, who)
      const sound = e.type === 'use' ? e.item : sounds[e.type]
      if (sound && (who === car || (e.type === 'gateCross' && e.target === car.id))) audio.play(sound, e)
    }
  }
  function draw(now, dt) {
    if (!dirty && (!moving || dragging) && !world.stale) return
    const before = time
    const elapsed = moving && !dragging && !jump ? dt * rates[rate] : 0
    if (elapsed) {
      time = film.read(time + elapsed).time
      focus()
    }
    if (time - before > elapsed + 0.001) {
      skipped = time
      jump = true
    }
    if (jump) {
      world.rewind()
      audio.stop()
    } else if (moving && !dragging) film.eachEvent(before, time, effects)
    // Only a chosen local scene gets sound and a possible cutaway.
    // A seek or a driver change releases the selection immediately.
    race.watchScene =
      selected?.type === 'course' &&
      car.id === me &&
      time >= selected.time - approach - 0.05 &&
      time < selected.time + 4
        ? selected.source
        : null
    if (moving && !dragging) audio.update(car, race, now)
    if (time >= film.end) play(false)
    instruments()
    dirty = world.render(jump ? 1 / 60 : elapsed, race, car, false, dt) !== true
    jump = false
  }
  function close() {
    if (signal.aborted) return
    lifecycle.abort()
    delete document.body.dataset.replay
    audio.stop()
    if (dialog.dataset.screen === 'replay') {
      if (dialog.open) dialog.close()
      dialog.replaceChildren()
      delete dialog.dataset.screen
    }
    onClose()
  }
  const keys = {
    Space: 'toggle',
    KeyA: 'prev',
    KeyD: 'next',
    KeyJ: 'earlier',
    KeyL: 'later',
    KeyT: 'course',
    KeyV: 'other',
    KeyR: 'rate'
  }
  dialog.addEventListener(
    'keydown',
    e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (keys[e.code]) {
        e.preventDefault()
        if (!e.repeat) control(keys[e.code])
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault()
        seek(time + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.05 : 5))
      }
    },
    { signal }
  )
  dialog.addEventListener(
    'click',
    e => {
      const button = e.target.closest('[data-film]')
      if (button) control(button.dataset.film)
    },
    { signal }
  )
  scrub.addEventListener(
    'pointerdown',
    e => {
      pointerTime = time
      dragging = true
      audio.stop()
      scrub.setPointerCapture(e.pointerId)
    },
    { signal }
  )
  scrub.addEventListener(
    'lostpointercapture',
    () => {
      dragging = false
      instruments()
    },
    { signal }
  )
  scrub.addEventListener('input', () => seek(scrub.valueAsNumber), { signal })
  dialog.addEventListener(
    'close',
    () => {
      if (!dialog.open) close()
    },
    { signal }
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) play(false)
    },
    { signal }
  )
  document.body.dataset.replay = 'open'
  film.read(film.end)
  field.sort((a, b) => a.rank - b.rank)
  seek(film.start)
  dialog.showModal()
  buttons.toggle.focus({ preventScroll: true })
  return { draw, close }
}
