import { restoreCooldowns } from '../shared/cooldowns.js'
import { embedded } from './assets.js'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow/latin-900.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-700-italic.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/barlow-condensed/latin-900.css'
import './style.css'
import { openRenderer } from './open-renderer.js'
import { frameStats, statsLine } from './stats.js'
import { startingRenderer } from './starting-renderer.js'
import { loadMeter } from './load-meter.js'
import { raceRate } from './race-rate.js'
import { gridFrames, gridStatus } from './load-progress.js'
import { createAudio } from './audio.js'
import { driverShow } from './course-cues.js'
import { createScore } from './score.js'
import { detectLayout, editKeyboard, keyboardMap, raceKeys } from './keyboard.js'
import { createGamepad } from './gamepad.js'
import {
  autoGas,
  preferences,
  savePreferences,
  updatePreference,
  boostControl,
  boostCaption,
  graphicsLabel
} from './preferences.js'
import { createHUD, startSignal } from './hud.js'
import { trainingRace } from './training.js'
import { createLessonOverlay } from './lesson.js'
import { raceFilm } from './race-film.js'
import { openReplay } from './replay.js'
import { finishCamera } from './finish-camera.js'
import { finalRoll, crossing } from './finish-shot.js'
import './finish-shot.css'
import { touchButtons } from './touch.js'
import { createThreat } from './threat.js'
import './threat.css'
import './stats.css'
import './browser-tip.css'
import { racePrediction } from './prediction.js'
import { garageControls } from './garage.js'
import { gridPreview } from './grid-preview.js'
import { readBuild } from './builds.js'
import {
  localFiles,
  savedDriver,
  writeEdits,
  exportDriver,
  importDriver,
  saveLimit,
  playerName
} from './progress.js'
import { powerFor } from '../shared/powers.js'
import { raceLink } from './race-link.js'
import { trackFor, trackSteps } from '../shared/track.js'
import { advanceBuild } from './build-steps.js'
import { lapsFor, RACE_LIMIT } from '../shared/tuning.js'
import { stripReadout } from './race-cues.js'
import { raceBest, raceTime, timingLog } from './records.js'
import * as ui from './menu.js'
import { browserTip } from './browser-tip.js'
import { nextCircuit, soloRace, soloProfile, SOLO_ID } from './solo.js'
import { LEVELS } from '../shared/rivals.js'

const $ = id => document.getElementById(id)
function storageStatus(transient) {
  document.body.dataset.storage = transient ? 'tab' : 'local'
  const label = document.querySelector('#tools .driver')
  if (label) ui.saveStatus(label)
  if (transient && $('loading').hidden && !$('modal').open && document.body.dataset.view !== 'race')
    warnSave()
}
function warnSave() {
  toast(
    files.conflict
      ? 'Another tab changed your save. Export this copy from Driver.'
      : 'This tab only. Export your save from Driver before closing.'
  )
}
const files = localFiles(undefined, storageStatus)
const { read, write } = files
let season = soloProfile(read, write, LEVELS, files.isolate)
let solo = null,
  networkId = null,
  localTimer = null,
  resumeAt = 0,
  lastStep = 0
const logbook = timingLog(read, write)
let records = logbook.read()
const driver = savedDriver(read('turbolido'), {
  name: 'Player ' + (10 + Math.floor(Math.random() * 90)),
  track: 'lido',
  ...readBuild()
})
const entry = () => ({ ...driver, power: powerFor(driver), gridAck: true, receipts: true, pings: true })
const save = (...keys) => writeEdits(files, driver, keys)
save(...Object.keys(driver))
window.addEventListener('storage', e => {
  if (e.key === 'turbolido.import') files.check()
})
let page = '',
  id,
  host,
  room,
  waitUntil = 0,
  race,
  me,
  muted = read('mute') === 'yes'
let awaitingGrid = false,
  submittedGrid = false,
  warmFrames = 0,
  firstGridAt = 0,
  holdGrid = false,
  sentReady = false
let predictField,
  lastFrame,
  received = 0,
  countdown,
  lastEvent,
  finishPlayed,
  timer,
  unlocked = false
// Cache the viewport shape so a sound or render tick never needs to
// force layout to frame the tournament. Both read this one local clock.
let aspect = innerWidth / Math.max(1, innerHeight)
window.addEventListener('resize', () => {
  aspect = innerWidth / Math.max(1, innerHeight)
  // The renderer discards the previous viewport on rotation. A grid
  // waiting for its drawing fence needs a new submission to finish.
  if (awaitingGrid) submittedGrid = false
})
const readShow = driverShow(car => id != null && car.id === id, () => aspect)
function encounters(track, car, time) {
  const ages = readShow(track, car, time)
  if (replay) return film.course.play(car, film.race, ages)
  if (ages && page === 'race' && !roll && !settings.reducedMotion) film?.course.record(car, race.time, ages)
  return ages
}
const audio = createAudio(encounters),
  hud = createHUD($('hud'), audio.play, activateGate)
const lesson = createLessonOverlay()
const threat = createThreat($('hud'))
const director = finishCamera($('hud'), $('touch'))
const flag = crossing()
let roll, previousBest
function resetFinish() {
  roll = null
  flag.hide()
  director.reset()
}
function showFlag() {
  for (const key of ['pending', 'toast', 'hud', 'touch', 'tags']) {
    const el = $(key)
    if (!el.hidden) el.hidden = true
  }
  flag.draw(me, previousBest)
}
function fileResult(heat, car) {
  const saved = logbook.score(heat, car)
  if (!saved) return
  records = saved.records
  if (race?.id === heat.id) previousBest = saved.previous
}
function saveFinish() {
  fileResult(race, me)
  if (solo?.complete) season.save(solo)
}
function completeHeat() {
  saveFinish()
  if (me.finish && !finishPlayed) {
    finishPlayed = true
    clearInputs()
    audio.play('finish')
  }
  // A local race normally runs through its finish. Close its timing
  // at the six minute limit even when we crossed on the very last tick.
  // A rematch can arrive early. Any scene change discards the shot.
  if (!solo || race.time >= RACE_LIMIT) roll = finalRoll(race, me, performance.now())
  if (roll) showFlag()
  else show('results')
}
const score = createScore()
let film, replay
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
const settings = preferences(read('turbolido.settings'), motionPreference.matches)
const boost = boostControl(settings, held => hud.boostLabel(boostCaption(settings), settings.tapBoost, held))
function music() {
  if (loading.dataset.failed) return
  audio.mute(muted, settings.effects, settings.reducedMotion)
  if (unlocked) score.sync(page === 'race' || !!replay, muted, settings.music)
}
function unlock() {
  if (loading.dataset.failed) return
  const context = audio.unlock()
  if (!unlocked) {
    unlocked = true
    score.unlock(context)
    music()
  } else score.unlock(context)
}
document.addEventListener('pointerdown', unlock)
document.addEventListener('keydown', unlock)
document.addEventListener('visibilitychange', music)
const loading = $('loading')
const meter = loadMeter($('load-meter'))
const rate = raceRate()
const stats = frameStats()
document.addEventListener('visibilitychange', rate.reset)
const menu = $('menu')
menu.inert = $('tools').inert = true
const starting = (step, label) =>
  loading.dispatchEvent(new CustomEvent('loadingstage', { detail: { step, label } }))
starting(1, 'Starting graphics')
const world = startingRenderer(
  openRenderer(encounters, failGraphics),
  renderer => {
    const info = document.body.dataset
    info.adapter = renderer.software ? 'cpu' : 'gpu'
    // Count pictures from the race, menus and replays in one place.
    const render = world.render
    world.render = (...args) => {
      const drawn = render(...args)
      if (drawn === true) stats.draw()
      return drawn
    }
    // Settings may already be open. Leave its controls and focus intact.
    const label = $('graphics-label')
    if (label) label.textContent = graphicsLabel(info.renderer, info.adapter, info.gpuName)
  },
  error => {
    console.error('Unable to start the renderer', error)
    failGraphics('graphics')
  }
)
// A failed worker or WebGPU attempt can replace the canvas after the
// player has opened the garage. Keep gestures on its stable parent.
const canvas = $('surface')
starting(2, 'Preparing your car')
let map, keyLabels
function refreshLabels() {
  keyLabels = raceKeys(settings)
  hud.keyboard(keyLabels)
}
function applySettings(key) {
  if (key !== false) savePreferences(files, settings, key)
  document.body.dataset.motion = settings.reducedMotion ? 'reduced' : 'full'
  boost.clear()
  hud.boostLabel(boostCaption(settings), settings.tapBoost)
  map = keyboardMap(settings.keyboard)
  refreshLabels()
  $('stats').hidden = !settings.stats
  world.configure(settings)
  music()
}
applySettings(false)
detectLayout(refreshLabels)
starting(3, 'Opening the paddock')
const preview = gridPreview(world, driver)
let showcaseReady = false
let introUntil = 0
// A press and its release can span several paints. Leave that interval to
// the controls, including the frame where a click replaces the menu. Keep
// direct manipulation of the garage camera and all live racing independent.
let menuQuietUntil = 0
let pressedMenuPointer = null
function prioritizeMenu(event) {
  if (event.pointerId === pressedMenuPointer) pressedMenuPointer = null
  if (page === 'race' || replay || canvas.contains(event.target)) return
  if (event.type === 'keydown' && (event.repeat || !['Enter', 'Space', 'Escape', 'Tab'].includes(event.code)))
    return
  if (event.type === 'pointerdown') pressedMenuPointer = event.pointerId
  menuQuietUntil = performance.now() + (page === 'garage' ? 64 : 140)
}
for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'keydown', 'input'])
  document.addEventListener(type, prioritizeMenu, { capture: true, passive: true })
window.addEventListener('blur', () => {
  pressedMenuPointer = null
})
function menuBusy(now) {
  return (
    now < introUntil ||
    now < menuQuietUntil ||
    (pressedMenuPointer !== null && now < menuQuietUntil + 900) ||
    $('modal').open ||
    navigator.scheduling?.isInputPending?.()
  )
}
function prepareShowcase() {
  if (showcaseReady) return
  showcaseReady = true
  world.customize(driver)
}

function toast(message) {
  clearTimeout(timer)
  $('toast').hidden = false
  $('toast').textContent = message
  timer = setTimeout(() => ($('toast').hidden = true), 3000)
}

const bay = garageControls({
  driver,
  world,
  canvas,
  read,
  write,
  save(...keys) {
    save(...keys)
    if (room) send('build', entry())
  },
  toast,
  draw: (data, state, slots) => ui.garage(data, state, slots, !!room),
  active: () => page === 'garage' && !$('modal').open
})
const canImport = () => page === 'home' || page === 'solo'
let candidate
function downloadSave() {
  const latest = savedDriver(read('turbolido'), driver)
  const profile = soloProfile(read, write, LEVELS)
  bay.syncSlots()
  const text = exportDriver(latest, bay.slots, logbook.read(), profile)
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.href = url
  link.download = 'Turbolido-' + latest.name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
async function inspectSave(field) {
  const file = field.files?.[0]
  if (!file || !canImport()) return
  field.value = ''
  const button = $('load-save')
  const message = $('save-error')
  message.textContent = ''
  button.disabled = true
  let parsed
  try {
    parsed = file.size <= saveLimit && importDriver(await file.text())
  } catch {
    // File was moved or the picker was closed before the read finished.
  }
  if (!field.isConnected || !$('modal').open || !canImport()) return
  button.disabled = false
  if (!parsed) {
    message.textContent = 'Choose a valid Turbolido save (.json). Your progress is unchanged.'
    message.scrollIntoView({ block: 'nearest' })
    button.focus({ preventScroll: true })
    return
  }
  candidate = parsed
  ui.modal('restore', driver, room, records, settings, muted, candidate)
}
function restoreSave() {
  if (!candidate || !canImport() || !$('modal').open || $('modal').dataset.screen !== 'restore') return
  const saved = files.restore(candidate)
  Object.assign(driver, candidate.driver)
  records = candidate.records
  season = soloProfile(read, write, LEVELS, files.isolate)
  bay.replaceSlots(candidate.slots)
  candidate = null
  world.customize(driver)
  show(page)
  toast(saved ? driver.name + ' · Save loaded' : 'Save loaded for this tab only')
}
function menuBack() {
  if (solo?.training) return leave('solo')
  if (page === 'garage' && bay.back()) return
  if (page === 'garage' && room) return show('lobby')
  leave()
}

function show(view) {
  resumeAt = 0
  // Home, solo and multiplayer can share the same in-progress preview.
  // Keep its elapsed time and progress when only the controls change.
  if (view === 'race' || view === 'garage' || page === 'garage' || page === 'race') meter.close()
  lesson.hide()
  replay?.close()
  if (view !== 'race' && view !== 'results') film = null
  resetFinish()
  delete document.body.dataset.inspection
  requested = null
  // Only the start screens can carry a held throttle onto the grid.
  if (view !== 'race' || !['lobby', 'solo', 'results'].includes(page)) {
    releaseTouch()
    keys.clear()
    boost.clear()
  }
  $('pending').hidden = true
  const playing = view === 'race'
  if (page === 'lobby' && view !== 'lobby') preview.close(playing ? race.track : driver.track)
  if (page === 'garage' && view !== 'garage') world.rotate()
  page = view
  document.body.dataset.view = view
  if ($('modal').open) $('modal').close()
  for (const el of ['hud', 'touch', 'tags']) $(el).hidden = !playing
  $('menu').hidden = playing
  $('wash').hidden = playing
  ui.tools(driver, playing, muted, !!solo)
  if (!playing) {
    clearInterval(localTimer)
    localTimer = null
    hud.reset()
    threat.reset()
    audio.stop()
  }
  if (view !== 'home' && view !== 'multi') introUntil = 0
  if (view === 'lobby' || view === 'garage') prepareShowcase()
  if (view === 'race') document.body.dataset.gridLoading = 'true'
  else delete document.body.dataset.gridLoading
  switch (view) {
    case 'home':
      world.select(driver.track)
      world.rotate()
      ui.home(driver)
      break
    case 'garage':
      bay.open()
      break
    case 'solo':
      season.refresh()
      world.select(driver.track)
      score.prepare(trackFor(driver.track).soundtrack)
      ui.solo(driver.track, season.level, season.saved, season.honours)
      break
    case 'multi':
      online()
      ui.friends(location.hash.slice(1, 6), driver.track)
      break
    case 'lobby':
      score.prepare(trackFor(room.track).soundtrack)
      ui.lobby(room, id, preview.view(room, id))
      break
    case 'results':
      ui.results(race.cars, id, host, records, solo, film?.samples > 1)
      if (files.transient) warnSave()
      break
    case 'race':
      $('menu').replaceChildren()
      score.prepare(trackFor(race.track).soundtrack)
      break
  }
  music()
}

let requested,
  connection,
  resyncBuild = false
function online() {
  return (connection ??= raceLink({
    open: () =>
      new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/race'),
    receive,
    offline(joined) {
      if (!joined) networkId = null
      if (solo) return
      if (page === 'race') boost.clear(true)
      if (joined && page !== 'race') toast('Connection lost. Reconnecting…')
      else if (!joined) id = null
    }
  }))
}
function activateGate() {
  if (page === 'race' && me?.power === 'swap' && !me.finish && !$('modal').open)
    send('input', { ...input(), swap: true })
}
function send(type, payload) {
  if (type === 'input' && me?.finish) return false
  if (solo) {
    if (type === 'input' && payload?.use) solo.fire()
    if (type === 'input' && payload?.swap) solo.swap()
    return false
  }
  const sent = connection?.send(type, payload) ?? false
  if (sent && type === 'input') pad.inputSent()
  return sent
}
function enter(action, payload) {
  if (online().ready) {
    requested = null
    send(action, payload)
    return
  }
  requested = { action, payload }
  toast('Connecting to the race server…')
}
function leave(view = 'home') {
  requested = null
  if (solo) {
    solo = null
    id = networkId
  } else send('leave')
  $('toast').hidden = true
  room = null
  race = null
  lastFrame = null
  if (location.hash) history.replaceState(null, '', location.pathname)
  show(view)
}
function soundEvent(event) {
  if (event.id <= lastEvent) return
  lastEvent = event.id
  if (event.type === 'pass') return
  if (event.type === 'impact' || event.type === 'scrape') {
    const car = race.cars.find(c => c.id === event.car)
    if (!car) return
    const track = trackFor(race.track)
    const focus = director.subject ?? me
    const ds = track.gap(event.s - focus.s)
    if (Math.abs(ds) > 175) return
    const mine = event.car === focus.id
    world.impact(event, car, mine)
    if (mine) {
      audio.impact(event, track)
      if (focus === me && event.source === 'rail' && event.type === 'impact') hud.action(event)
      if (focus === me) pad.rumble(event.strength ?? 0.22, event.type === 'impact' ? 150 : 55)
    } else if (
      Math.abs(ds) < 48 &&
      event.other !== focus.id &&
      (event.source !== 'car' || !event.other || event.car < event.other)
    ) {
      const p = track.sample(event.s, event.x, event.route),
        q = track.sample(focus.s, focus.x, focus.route)
      const dx = p.x - q.x,
        dz = p.z - q.z
      const pan = (dx * Math.cos(q.heading) + dz * Math.sin(q.heading)) / 14
      const volume = 0.5 * Math.max(0, 1 - Math.hypot(dx, dz, p.y - q.y) / 48) ** 2
      if (volume > 0.01) audio.impact(event, track, Math.max(-1, Math.min(1, pan)), volume)
    }
    return
  }
  world.event(
    event,
    race.cars.find(c => c.id === event.car)
  )
  if (event.type === 'gateLock' || event.type === 'gateCross' || event.type === 'gateMiss') {
    const mine = event.car === id
    if (!mine && event.target !== id) return
    const opponent = race.cars.find(c => c.id === (mine ? event.target : event.car))
    if (event.type === 'gateLock') {
      audio.play(mine ? 'gateWind' : 'gateAlert')
      pad.rumble(mine ? 0.2 : 0.41, 105)
    } else if (event.type === 'gateCross') {
      const charge = mine && event.gain > 0.5 ? ' +' + Math.round(event.gain) + '%' : ''
      hud.message(
        mine ? 'Passed ' + opponent.name : 'Swapped by ' + opponent.name,
        'Shiftgate' + charge,
        '#cea5ff',
        5
      )
      audio.play('gateCross')
      pad.rumble(0.48, 135)
    } else if (event.reason !== 'shield') {
      const gain = mine && event.gain > 0.5 ? ' +' + Math.round(event.gain) + '%' : ''
      hud.message(
        mine ? (event.reason === 'blocked' ? 'Road blocked' : 'Lock broken') : 'Evaded',
        'Shiftgate' + gain,
        '#cea5ff',
        4
      )
      audio.play('gateMiss')
    }
    return
  }
  if (event.attacker === id && (event.type === 'hit' || event.type === 'block')) {
    hud.action(event, race.cars.find(c => c.id === event.car)?.name || 'Rival')
    audio.play(event.type === 'hit' ? 'confirm' : 'blocked')
  }
  if (event.car !== id) return
  const laps = lapsFor(race.track, race)
  const attacker = event.attacker && race.cars.find(c => c.id === event.attacker)?.name
  hud.action(event, null, attacker)
  const sounds = {
    pickup: 'pickup',
    hit: 'impact',
    block: 'parry',
    use: event.item,
    power: 'trait',
    pad: 'pad',
    jump: 'jump',
    lap: event.lap === laps ? 'lap' : 'splitTime',
    drift: 'drift'
  }
  if (sounds[event.type]) audio.play(sounds[event.type], event)
  if (event.type === 'hit') {
    world.shake()
    pad.rumble(0.64, 155)
  }
  if (event.type === 'pad') pad.rumble(0.24, 90)
  if (event.type === 'drift') {
    const thrust = Math.min(1, event.burst ?? 0.5)
    if (thrust) pad.rumble(0.12 + 0.24 * thrust, Math.round(52 + 82 * thrust))
  }
  if (event.type === 'pickup') pad.rumble(0.18, 55)
  if (event.type === 'use') pad.rumble(0.32, 72)
  if (event.type === 'padEnd') {
    const total = stripReadout(event.gain, event.burst)
    if (total) hud.message(total, 'Strip')
    return
  }
  const text = {
    jump: 'Air boost',
    lap: event.lap === laps ? 'Final lap' : 'Lap ' + event.lap + ' / ' + laps,
    drift:
      event.burst == null
        ? 'Drift boost'
        : event.burst >= 0.01
          ? `Drift +${Math.round(100 * event.burst) / 100} s`
          : '',
    split: trackFor(race.track).branch(event.s ?? me.s)?.name || 'Shortcut'
  }
  if (event.type === 'lap') hud.message(text.lap, raceTime(event.split), null, 6)
  else if (text[event.type]) hud.message(text[event.type])
}

function openGrid(data) {
  rate.reset()
  resetFinish()
  $('hud').hidden = $('touch').hidden = $('tags').hidden = false
  if (race?.id !== data.race.id) {
    records = logbook.read()
    previousBest = raceBest(records[data.race.track], data.race)
  }
  // A reconnect can span a return to the lobby and a new circuit. Close
  // any previous race's dialog and load its replacement like a fresh grid.
  const continuing = page === 'race' && !solo && race?.id === data.race.id
  if (!solo) room.track = data.race.track
  race = data.race
  if (continuing && film?.race.id === race.id) film.record(race, true)
  else film = solo?.training ? null : raceFilm(race)
  me = race.cars.find(c => c.id === id)
  threat.reset()
  lastEvent = race.sequence
  predictField = racePrediction()
  lastFrame = null
  finishPlayed = !!me.finish
  awaitingGrid = !!data.waiting
  submittedGrid = sentReady = false
  warmFrames = firstGridAt = 0
  holdGrid = false
  countdown = awaitingGrid ? 4 : race.time > 0 ? 0 : 3
  received = performance.now()
  prepareShowcase()
  world.setup(race, id, awaitingGrid)
  if (!continuing) show('race')
  else hud.reset()
  if (awaitingGrid) gridProgress()
  if (countdown === 3) audio.play('countdown')
  send('input', input())
}

function receive(data, queuedMs = 0) {
  if (data.type === 'hello' || data.type === 'restored' || data.lost) networkId = data.id
  if (solo) return
  switch (data.type) {
    case 'hello':
      id = data.id
      if (requested) {
        $('toast').hidden = true
        enter(requested.action, requested.payload)
      }
      return
    case 'restored':
      resyncBuild = !!room && (page === 'garage' || page === 'lobby')
      id = data.id
      host = data.host
      if (page === 'results') ui.results(race.cars, id, host, records, solo, film?.samples > 1)
      if (page !== 'race') toast('Back online')
      return
    case 'error':
      if (data.lost) {
        id = data.id
        leave()
      }
      return toast(data.message)
    case 'host':
      host = data.id
      if (page === 'results') ui.results(race.cars, id, host, records, solo, film?.samples > 1)
      return
    case 'pings':
      if (!room) return
      room.pings = data.pings
      if (page === 'lobby') ui.pings(room)
      return
    case 'lobby':
      // Keep the last readings on screen until the next set arrives.
      data.pings = room?.pings
      room = data
      host = room.players[0].id
      waitUntil = performance.now() + (data.wait * 1000) / 60
      if (resyncBuild) {
        resyncBuild = false
        send('build', entry())
      }
      if (page === 'garage') return
      if (page === 'lobby') {
        score.prepare(trackFor(room.track).soundtrack)
        ui.lobby(room, id, preview.view(room, id))
        if ($('modal').open && $('modal').dataset.screen === 'circuits' && id !== host) $('modal').close()
      } else show('lobby')
      return
    case 'receipt':
      // Sent before the first frame showing the flag. The server retains
      // our last result if a host rematches while our seat is offline.
      if (data.driver.id === id) {
        if (race?.id === data.race) me.assisted = data.driver.assisted
        fileResult({ id: data.race, track: data.track }, data.driver)
      }
      return
    case 'grid':
      resyncBuild = false
      // Rejoining the same completed heat sends grid + results again.
      // Retain the recording, current playhead and final classification.
      if ((page === 'results' || roll) && race?.id === data.race.id) return
      // A restored race can be the first reply to a join if the original
      // socket was lost before the lobby acknowledgement arrived.
      room ??= { code: data.code, quick: data.quick, track: data.race.track }
      openGrid(data)
      return
    case 'frame':
    case 'results':
      if (!race || page !== 'race' || roll) return
      awaitingGrid = false
      film.record(data, data.type === 'results')
      lastFrame = data
      received = performance.now() - queuedMs
      race.time = data.time
      restoreCooldowns(race.pickups, data.hidden)
      restoreCooldowns(race.obstacles, data.cleared)
      for (const event of data.events) soundEvent(event)
      if (data.type === 'results') {
        data.cars.forEach((c, i) => Object.assign(race.cars[i], c))
        completeHeat()
      }
  }
}

const keys = new Map()
// Presenting a WebGL frame can stall animation callbacks for well over a
// physics tick. Keep advancing the same fixed-step accumulator from a timer
// and from paints. Monotonic timestamps mean a tick is never charged twice.
function advanceSolo() {
  if (
    !solo ||
    solo.paused ||
    solo.complete ||
    solo.training?.step === 'done' ||
    awaitingGrid ||
    page !== 'race'
  )
    return
  const now = performance.now()
  const running = !me.finish
  const training = solo.training
  const step = training?.step
  const command = input()
  if (resumeAt) {
    lastStep = now
    const pending = $('pending')
    if (now < resumeAt && !(command.gas || command.brake || command.steer || command.drift || command.boost)) {
      const label = 'Resuming in ' + Math.ceil((resumeAt - now) / 1000)
      if (pending.textContent !== label) pending.textContent = label
      if (pending.hidden) pending.hidden = false
      return
    }
    resumeAt = 0
    pending.hidden = true
  }
  solo.advance((now - lastStep) / 1000, command, world.renderTick, countdown)
  lastStep = now
  if (training) {
    if (training.step === 'done' && step !== 'done') {
      clearInterval(localTimer)
      localTimer = null
      clearInputs()
      audio.stop()
      audio.play('finish')
    }
    return
  }
  // A timer may reach the flag before the next paint or a pause click.
  if ((running && me.finish) || solo.complete) saveFinish()
}
function startSolo(cup = null, { training = false, oneLap = false } = {}) {
  clearInterval(localTimer)
  localTimer = null
  records = logbook.read()
  const entryData = entry()
  if (training) clearInputs()
  solo = training
    ? trainingRace(entryData)
    : soloRace(entryData, season.level, cup, (sample, force) => film.record(sample, force), records, oneLap)
  id = SOLO_ID
  room = null
  host = null
  requested = null
  $('toast').hidden = true
  hud.reset()
  openGrid({ race: solo.race, waiting: true })
}

function raceMenu() {
  rate.reset()
  if (solo?.training?.step === 'done') return leave('solo')
  if (roll) return show('results')
  if (solo && (me.finish || solo.complete)) {
    solo.skipFinish()
    return completeHeat()
  }
  clearInputs()
  if (solo) {
    if (resumeAt) {
      resumeAt = 0
      $('pending').hidden = true
    }
    solo.pause(true)
    audio.stop()
    ui.modal('pause', driver, null, records, settings, muted, solo)
  } else ui.modal('exit', driver, room, records)
}
$('modal').addEventListener('close', () => {
  if (!$('modal').open) candidate = null
  if (page === 'race' && solo?.paused && !$('modal').open && !loading.dataset.failed) {
    // Done, Escape and the gamepad Back button leave a settings or help
    // panel without dropping a driver back into a bend at racing speed.
    if ($('modal').dataset.screen !== 'pause') return raceMenu()
    solo.pause(false)
    lastStep = prev = performance.now()
    if (!solo.training && solo.ticks > 0 && !awaitingGrid) resumeAt = lastStep + 2000
  }
})
function unfocus() {
  if (page === 'race' && solo && !solo.paused && solo.training?.step !== 'done') raceMenu()
  else clearInputs()
}
const pad = createGamepad({
  change(use, swap) {
    if (page === 'race') send('input', { ...input(), use, swap })
  },
  disconnected() {
    if (boost.clear(true) && page === 'race') send('input', input())
  },
  watch(step) {
    if (!director.active) return false
    director.cycle(step)
    return true
  },
  start: raceMenu,
  back: menuBack,
  look: (dx, dy, zoom) => {
    if (dx || dy) world.rotate(dx, dy)
    if (zoom !== 1) world.zoom(zoom)
  },
  wake: unlock,
  vibration: () => settings.vibration && !settings.reducedMotion
})

let driftRequested = false,
  lessonInput
function input() {
  if (me?.finish) return {}
  const held = new Set(keys.values())
  const manual = boost.read(
    pad.mix({
      steer: Number(held.has('right')) - Number(held.has('left')) || touchSteer,
      gas: held.has('gas'),
      brake: held.has('brake'),
      drift: held.has('drift'),
      boost: held.has('boost')
    })
  )
  const driving = page === 'race' && !resumeAt && !$('modal').open && !document.hidden && document.hasFocus()
  const controls = autoGas(manual, settings, driving)
  if (solo?.training) lessonInput = controls
  driftRequested = controls.drift
  return controls
}
function press(key, down, physical, canceled) {
  if (!key) return
  if (down) keys.set(physical, key)
  else keys.delete(physical)
  if (canceled && key === 'boost') boost.clear(true)
  if (page === 'race') send('input', { ...input(), use: down && key === 'use', swap: down && key === 'swap' })
}
// Prediction and solo simulation always read the latest stick position.
// Coalesce motion for the server. Release goes out immediately even if
// a high-refresh display generated several moves between network ticks.
let touchSteer = 0,
  lastSteerSend = -Infinity,
  steerTimer
function publishStick() {
  steerTimer = undefined
  if (page !== 'race' || solo) return
  lastSteerSend = performance.now()
  send('input', input())
}
const releaseTouch = touchButtons($('touch'), boostCaption(settings), press, value => {
  touchSteer = value
  if (!value) clearTimeout(steerTimer)
  else if (steerTimer != null || page !== 'race' || solo) return
  const delay = lastSteerSend + 1000 / 30 - performance.now()
  if (value && delay > 0) steerTimer = setTimeout(publishStick, delay)
  else publishStick()
})
hud.boostLabel(boostCaption(settings), settings.tapBoost)
function clearInputs() {
  releaseTouch()
  keys.clear()
  boost.clear()
  pad.clear()
  if (page === 'race') send('input', input())
}
const networkTimer = setInterval(() => {
  connection?.poll(!document.hidden)
  if (!solo && page === 'race' && connection?.ready) send('input', input())
  // A hidden tab never draws its grid. Don't keep the others waiting for it.
  if (!solo && awaitingGrid && !sentReady && document.hidden) sentReady = send('ready', { race: race.id })
}, 200)
window.addEventListener('blur', unfocus)
window.addEventListener('pagehide', () => {
  if (page === 'race' && solo && (me.finish || solo.complete)) {
    solo.skipFinish()
    saveFinish()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) unfocus()
})
window.addEventListener('keydown', e => {
  if (
    !loading.hidden ||
    $('modal').open ||
    e.defaultPrevented ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.isComposing ||
    e.target.isContentEditable ||
    e.target.matches?.('input,textarea,select')
  )
    return
  if (solo?.training?.step === 'done') {
    if (e.code === 'Escape' || (e.code === 'Enter' && !e.target.closest?.('button'))) {
      e.preventDefault()
      if (!e.repeat) leave('solo')
    }
    return
  }
  if (page === 'garage' && bay.keys(e)) {
    e.preventDefault()
    return
  }
  // A held key can outlive a dialog, a rebind or a pause. Only a fresh
  // press starts an action. This also keeps item and toggle taps singular.
  const action = map[e.code]
  if (e.repeat && action) {
    if (page === 'race' || keys.has(e.code)) e.preventDefault()
    return
  }
  if (e.code === 'Escape') {
    e.preventDefault()
    if (e.repeat) return
    if (page === 'race') {
      raceMenu()
    } else menuBack()
  } else if (
    (page === 'lobby' ||
      ((page === 'solo' || page === 'results') && action === 'gas' && e.code !== 'ArrowUp')) &&
    action &&
    action !== 'use' &&
    action !== 'swap' &&
    !(e.code === 'Space' && e.target.closest?.('button'))
  ) {
    e.preventDefault()
    press(action, true, e.code)
  } else if (page === 'race' && director.active && ['left', 'right'].includes(action)) {
    e.preventDefault()
    director.cycle(action === 'left' ? -1 : 1)
  } else if (page === 'race' && action) {
    if (
      e.target.closest?.('button') &&
      ['Enter', 'NumpadEnter', 'Space'].includes(e.code) &&
      e.target.matches(':focus-visible')
    )
      return
    e.preventDefault()
    // Both Shift keys (or E and Enter) can be down together. Keep their
    // releases independent without sending a second item or swap edge.
    if ((action === 'use' || action === 'swap') && [...keys.values()].includes(action))
      keys.set(e.code, action)
    else press(action, true, e.code)
  }
})
window.addEventListener('keyup', e => press(keys.get(e.code), false, e.code))

function customize(key, value) {
  if (page === 'garage') return bay.edit(key, value)
  driver[key] = value
  save(key)
  if (key !== 'power') {
    showcaseReady = true
    world.customize(driver)
  }
  ui.home(driver)
}
document.addEventListener('input', e => {
  const slider = e.target
  if (slider.id === 'alias') slider.setCustomValidity('')
  if (slider.type !== 'range' || !updatePreference(settings, slider.dataset.setting, slider.value)) return
  savePreferences(files, settings, slider.dataset.setting)
  music()
  slider.style.setProperty('--level', slider.value + '%')
  slider.nextElementSibling.value = slider.value + '%'
})
document.addEventListener('click', async e => {
  const button = e.target.closest('button')
  if (!button) return
  if (e.detail && page === 'race') button.blur()
  if (button.dataset.setting && updatePreference(settings, button.dataset.setting, button.value)) {
    for (const candidate of button.parentNode.children)
      candidate.setAttribute('aria-pressed', String(candidate === button))
    applySettings(button.dataset.setting)
    audio.play('click')
    return
  }
  if (page === 'lobby' && button.dataset.bot) {
    const slot = Number(button.dataset.bot)
    const levels = Object.keys(LEVELS)
    const level = levels[(levels.indexOf(room.botLevels[slot]) + 1) % levels.length]
    // Show the choice now so quick repeated presses keep stepping.
    room.botLevels[slot] = level
    send('botLevel', { slot, level })
    ui.lobby(room, id, preview.view(room, id))
    audio.play('click')
    return
  }
  if (page === 'lobby' && button.dataset.entrant) {
    const selected = preview.view(room, id, button.dataset.entrant)
    ui.inspectEntrant(room, selected)
    audio.play('click')
    return
  }
  if (button.dataset.power) {
    $('modal').close()
    audio.play('click')
    customize('power', button.dataset.power)
    $('menu').querySelector('[data-act="abilities"]')?.focus({ preventScroll: true })
    return
  }
  if (button.dataset.track) {
    const selected = trackFor(button.dataset.track)
    $('modal').close()
    audio.play('click')
    if (page === 'lobby') {
      send('track', { track: selected.id })
    } else {
      driver.track = selected.id
      save('track')
      world.select(selected.id)
      if (page === 'multi') ui.friends($('code').value, selected.id)
      else if (page === 'solo') {
        score.prepare(selected.soundtrack)
        ui.solo(driver.track, season.level, season.saved, season.honours)
      } else ui.home(driver)
    }
    return
  }
  if (button.dataset.level) {
    audio.play('click')
    season.choose(button.dataset.level)
    ui.solo(driver.track, season.level, season.saved, season.honours)
    $('menu').querySelector('[data-level][aria-pressed=true]')?.focus({ preventScroll: true })
    return
  }
  if (button.dataset.bay && page === 'garage') {
    audio.play('click')
    return bay.action(button.dataset.bay)
  }
  const action = button.dataset.act
  if (!action) return
  audio.play('click')
  switch (action) {
    case 'solo':
      show('solo')
      break
    case 'solo-home':
      leave('solo')
      break
    case 'rivals':
    case 'standings':
      ui.modal(action, driver, room, records, settings, muted, solo)
      break
    case 'replay':
      if (page === 'results' && !replay && film?.samples > 1) {
        score.prepare(trackFor(race.track).soundtrack)
        const onClose = () => {
          replay = null
          music()
        }
        replay = openReplay($('modal'), film, id, world, audio, onClose, !settings.reducedMotion)
        music()
      }
      break
    case 'training':
      if (page === 'home' || page === 'solo') startSolo(null, { training: true })
      break
    case 'training-again':
      if (solo?.training) startSolo(null, { training: true })
      break
    case 'training-exit':
      if (solo?.training) leave('solo')
      break
    case 'sprint':
    case 'one-lap':
      startSolo(null, { oneLap: action === 'one-lap' })
      break
    case 'next-circuit':
      if (page === 'results' && solo && !solo.cup) {
        driver.track = nextCircuit(solo.race.track).id
        save('track')
        startSolo(null, { oneLap: solo.race.oneLap })
      }
      break
    case 'restart':
      if (solo) startSolo(solo.cup, { oneLap: solo.race.oneLap })
      break
    case 'series':
      season.refresh()
      if (season.saved) ui.modal('replaceSeries', driver, room, records, settings, muted, season.saved)
      else startSolo(season.replace(driver.track))
      break
    case 'replace':
    case 'continue':
      if (season.refresh()) {
        // The confirmation belonged to an older round. Show the new series
        // before accepting another replace or continue command.
        if (solo) leave('solo')
        else show('solo')
        toast('Series updated in another tab. Check the next round.')
      } else if (action === 'replace') startSolo(season.replace(driver.track))
      else if (season.saved) startSolo(season.saved)
      break
    case 'sound':
      muted = !muted
      write('mute', muted ? 'yes' : 'no')
      if (button.classList.contains('toggle-mix')) {
        button.textContent = muted ? 'Muted · Unmute' : 'Mute all'
        button.setAttribute('aria-pressed', String(muted))
      }
      ui.tools(driver, page === 'race', muted, !!solo)
      music()
      break
    case 'screen':
      if (document.fullscreenElement) await document.exitFullscreen()
      else document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen unavailable'))
      break
    case 'exit':
      raceMenu()
      break
    case 'export-save':
      downloadSave()
      break
    case 'load-save':
      if (canImport()) $('save-file')?.click()
      break
    case 'restore':
      restoreSave()
      break
    case 'defaults':
      Object.assign(settings, preferences(null, motionPreference.matches))
      applySettings()
      ui.modal('settings', driver, room, records, settings, muted, rate.latest)
      break
    case 'keyboard':
      ui.modal(action, driver, room, records, settings, muted)
      editKeyboard($('modal'), settings, () => {
        clearInputs()
        applySettings('keyboard')
        audio.play('click')
      })
      break
    case 'settings': {
      const returning = $('modal').open && $('modal').dataset.screen === 'keyboard'
      if (page === 'lobby' || page === 'solo' || page === 'results') clearInputs()
      ui.modal(action, driver, room, records, settings, muted, rate.latest)
      if (returning) $('modal').querySelector('[data-act=keyboard]').focus()
      break
    }
    case 'name':
    case 'abilities':
    case 'circuits':
    case 'help':
      if (action === 'name' || action === 'circuits') records = logbook.read()
      ui.modal(action, driver, room, records, settings, muted)
      break
    case 'close':
      $('modal').close()
      break
    case 'home':
      if (page === 'garage' && room) return show('lobby')
      leave()
      break
    case 'leave':
      leave()
      break
    case 'multi':
    case 'garage':
      show(action)
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText(location.origin + location.pathname + '#' + room.code)
        toast('Invite link copied')
      } catch {
        toast('Room code  ' + room.code)
      }
      break
    case 'create':
    case 'quick':
      enter(action, entry())
      break
    case 'fillBots':
      send('fillBots', { enabled: !room.fillBots })
      break
    case 'start':
    case 'again':
      send(action)
      break
    default: {
      const key = action.slice(0, -1),
        list = Object.keys(ui.options[key] || {})
      if (!list.length) break
      const step = action.endsWith('+') ? 1 : -1
      customize(key, list[(list.indexOf(driver[key]) + step + list.length) % list.length])
    }
  }
})
document.addEventListener('submit', e => {
  e.preventDefault()
  if (e.target.id === 'join') {
    enter('join', { ...entry(), code: $('code').value.trim() })
  } else if (e.target.id === 'rename') {
    const name = playerName($('alias').value)
    if (!name) {
      const field = $('alias')
      field.setCustomValidity('Include a letter or number in your name.')
      field.reportValidity()
      return
    }
    driver.name = name
    // A series or online replay reuses the loaded circuit, which can
    // differ from the driver's selection on the home screen.
    if (page === 'lobby') preview.view(room, id)
    else world.customize(page === 'results' ? { ...driver, track: race.track } : driver)
    if (page === 'lobby' || (page === 'garage' && room)) send('rename', { name })
    save('name')
    $('modal').close()
    ui.tools(driver, false, muted)
  }
})
document.addEventListener('change', e => {
  if (e.target.id === 'save-file') inspectSave(e.target)
  if (page === 'garage' && e.target.id === 'color') customize(e.target.dataset.tint, e.target.value)
})
window.addEventListener('hashchange', () => {
  if (!embedded && location.hash && !room && !solo) show('multi')
})

function gridProgress(ticks) {
  let title = trackFor(race.track).name
  if (ticks != null) {
    // The server has started the clock while this device is still drawing.
    // Give the driver the same pedals and start signal through the handoff.
    if (document.body.dataset.gridLoading !== 'live') document.body.dataset.gridLoading = 'live'
    const signal = startSignal(ticks)
    title = ticks < 0 ? 'Start in ' + signal : signal || 'Race live'
  }
  const stage = world.loadingStatus('race')
  const status = awaitingGrid ? gridStatus(stage, world.software, warmFrames, submittedGrid) : stage
  meter.update('grid-' + race.id, title, status, world.software ? 6 : 1.4)
}

function showPreviewProgress() {
  // The result sheet and replay are usable while the parked car is
  // rendering. A background frame must not obscure either one.
  if (page === 'results') return meter.close()
  const editing = page === 'garage'
  const track = trackFor(page === 'lobby' && room ? room.track : driver.track)
  meter.update(editing ? 'garage' : track.id, editing ? 'Garage' : track.name,
    world.loadingStatus(page), world.software ? 2.5 : .9)
}

function startTone(ticks) {
  const seconds = Math.max(0, Math.ceil(-ticks / 60))
  if (seconds >= countdown) return
  audio.play(seconds ? 'countdown' : 'go')
  countdown = seconds
}

function slowSoloGrid(now) {
  // firstGridAt is set only after an actual software solo grid is on screen.
  return firstGridAt > 0 && now - firstGridAt >= 1000
}

// Present either the local simulation or a forecast of the latest server frame.
function advance(now, dt) {
  if (roll) {
    if (!roll.advance(now)) return show('results')
    world.render(dt, roll.view, roll.driver)
    audio.update(roll.driver, roll.view, now)
    return
  }
  // Pause holds the drivers and local effects. Keep preparing the grid
  // while the player has Settings, Help or the pause menu open.
  if (solo?.paused && !awaitingGrid) return
  let ticks = -180
  if (awaitingGrid) {
    if (sentReady) {
      meter.close()
      const pending = $('pending')
      pending.hidden = false
      if (pending.textContent !== 'Waiting for drivers…') pending.textContent = 'Waiting for drivers…'
    } else gridProgress()
    // The map and the local event clock both read the racing line. Let
    // the meter paint and controls respond during a cold or instant start.
    const steps = trackSteps(trackFor(race.track))
    if (steps && !advanceBuild(steps)) return
    let lights = null
    if (document.body.dataset.gridLoading === 'lights') {
      solo.warmLights((now - lastStep) / 1000)
      lastStep = now
      // Keep four on the grid with the live load meter if the worker
      // needs more than two seconds. Three always means ready to start.
      lights = Math.min(-181, solo.ticks)
      if (!solo.paused) startTone(lights)
    }
    hud.update(race, me, lights, pad.active, Infinity, null, lights != null && input().gas)
    if (!submittedGrid) {
      submittedGrid = world.render(dt, race, me, false, dt, slowSoloGrid(now)) === true
    } else if (!sentReady && world.drawComplete()) {
      // Re-render the start after texture and material callbacks have run.
      // No simulation time is spent on these frames.
      if (++warmFrames < gridFrames(world.software)) {
        if (warmFrames === 1 && world.software && solo && !solo.training) {
          firstGridAt = performance.now()
          if (!solo.paused && now - received > 3000) {
            solo.warmLights()
            lastStep = now
            countdown = 6
            document.body.dataset.gridLoading = 'lights'
            delete document.body.dataset.opening
          }
        }
        submittedGrid = false
        return
      }
      delete document.body.dataset.gridLoading
      delete document.body.dataset.opening
      meter.close()
      if (solo) {
        awaitingGrid = false
        lastStep = performance.now()
        localTimer = setInterval(advanceSolo, 1000 / 60)
        // On an exceptionally slow software device a single grid draw
        // can outlast a whole light. Reuse the finished grid underneath
        // the animated countdown and leave the renderer free for GO.
        holdGrid = slowSoloGrid(lastStep)
        if (solo.training) countdown = 0
      } else sentReady = send('ready', { race: race.id })
    }
    return
  }
  if (solo) {
    advanceSolo()
    if (resumeAt) {
      // Apply camera edits while the car, opponents and course cues wait.
      world.render(0, race, me, false, dt)
      return
    }
    ticks = solo.ticks
    startTone(ticks)
    for (const event of race.events) soundEvent(event)
    if (solo.complete) return completeHeat()
  } else if (lastFrame) {
    const age = Math.max(0, (now - received) * 0.001)
    ticks = predictField(race, me, lastFrame, input(), dt, now / 1000, age, connection.roundTrip)
    startTone(ticks)
  }
  if (me.finish && !finishPlayed) {
    finishPlayed = true
    clearInputs()
    audio.play('finish')
  }
  const pending = $('pending')
  const issue = solo
    ? ''
    : !connection.ready
      ? 'Reconnecting…'
      : now - received >= 750
        ? 'Waiting for server…'
        : connection.roundTrip >= 750
          ? 'Connection slow · Controls delayed'
          : ''
  const remaining = solo?.training
    ? Infinity
    : solo
      ? RACE_LIMIT - race.time
      : (lastFrame?.remaining ?? Infinity)
  const focus = solo ? me : director.update(race, me, remaining, pad.active)
  const atFlag = me.finish != null && focus === me
  if (atFlag && !issue) showFlag()
  else {
    flag.hide()
    if ($('tags').hidden) $('tags').hidden = false
    if (pending.hidden === !!issue) pending.hidden = !issue
    if (issue) {
      $('toast').hidden = true
      if (pending.textContent !== issue) pending.textContent = issue
    }
  }
  race.gridTicks = ticks
  if (focus === me && !atFlag) {
    hud.update(
      race,
      me,
      solo?.training ? ticks + 60 : ticks,
      pad.active,
      remaining,
      solo ? null : lastFrame,
      ticks < 0 && input().gas,
      driftRequested,
      world.software && solo && !solo.training && ticks >= 0 ? world.renderTick : null
    )
    if (threat.update(race, me, now, !pending.hidden)) audio.play('warning')
  }
  const frameTime = dt
  if (solo?.training) {
    lesson.update(solo.training, keyLabels, pad.active, lessonInput, settings.tapBoost)
    if (solo.training.step === 'done') return
    dt *= solo.training.scale
  }
  const view = solo?.training ? solo.presentation() : race
  const driverPose = solo?.training ? view.cars[0] : focus
  const drawn = holdGrid && ticks < 0 && !world.stale
    ? undefined
    : world.render(dt, view, driverPose, false, frameTime)
  if (drawn === true && ticks >= 0 && !me.finish && !document.hidden && !$('modal').open) {
    rate.frame(now, drawn, settings.quality)
  }
  // A late join or the server's loading deadline can put us in a live
  // race before the first picture. Keep controls live and progress visible
  // through both unfinished builds and skipped frames.
  if (document.body.dataset.gridLoading) {
    if (drawn === true) {
      delete document.body.dataset.gridLoading
      delete document.body.dataset.opening
      meter.close()
    } else gridProgress(!solo && lastFrame ? ticks : null)
  }
  audio.update(driverPose, view, now)
  if (!solo && !drawn && !settings.reducedMotion) film.course.catchUp(driverPose, view, readShow)
  score.drive(me.s / (trackFor(race.track).length * lapsFor(race.track, race)))
}

let prev = performance.now()
function failGraphics(reason) {
  if (loading.dataset.failed) return
  meter.close()
  if ($('modal').open) $('modal').close()
  clearInputs()
  clearInterval(localTimer)
  clearInterval(networkTimer)
  connection?.send('leave')
  connection?.close()
  score.sync(false, true, 0)
  audio.stop()
  loading.dispatchEvent(new CustomEvent('stalled', { detail: reason }))
}

function frame(now) {
  if (loading.dataset.failed) return
  try {
    nextFrame(now)
  } catch (error) {
    console.error('Unable to display a frame', error)
    failGraphics(document.body.dataset.renderer === 'webgpu' ? 'graphics' : 'game')
  }
}
function nextFrame(now) {
  if (loading.hidden) pad.poll(now)
  const sample = stats.tick(now)
  if (sample && settings.stats) {
    const { renderer, gpuName: name } = document.body.dataset
    const ping = room && connection?.ready ? connection.roundTrip : undefined
    $('stats').textContent = statsLine(sample, { renderer, name, resolution: world.resolution, ping })
  }
  const dt = Math.min((now - prev) / 1000, 0.1)
  prev = now
  if (page === 'race') advance(now, dt)
  else if (replay) replay.draw(now, dt)
  else {
    if (document.body.dataset.opening) showPreviewProgress()
    if (page === 'lobby' && room.quick)
      $('wait').textContent = Math.max(0, Math.ceil((waitUntil - now) / 1000))
    if (menuBusy(now)) {
      requestAnimationFrame(frame)
      return
    }
    // Present the controls before starting a cold model build. Give the
    // browser a chance to paint again before loading traffic and scenery.
    if (!showcaseReady) {
      prepareShowcase()
      requestAnimationFrame(frame)
      return
    }
    // Prioritise the selected car on a direct visit to the workshop.
    // A race request can still start its own preparation immediately.
    if (page !== 'garage' && (page !== 'home' || !document.body.dataset.opening)) world.prepare?.()
    // Results already have the race scene. The home circuit may be
    // different after a championship round or an online race.
    if (page !== 'garage' && page !== 'results') {
      const steps = trackSteps(trackFor(room?.track ?? driver.track))
      // A worker can build its copy in parallel. The local renderer shares
      // this object and would force the geometry to finish synchronously.
      if (steps && !advanceBuild(steps) && document.body.dataset.drawing === 'local') {
        requestAnimationFrame(frame)
        return
      }
    }
    if (world.render(dt, null, null, page === 'garage') === false) {
      showPreviewProgress()
      requestAnimationFrame(frame)
      return
    }
    meter.close()
  }
  if (document.body.dataset.opening && page !== 'race') delete document.body.dataset.opening
  requestAnimationFrame(frame)
}
show(!embedded && location.hash.length === 6 ? 'multi' : 'home')
browserTip()
if (!loading.dataset.failed) {
  starting(4, 'Ready')
  document.body.dataset.opening = 'true'
  menu.inert = $('tools').inert = false
  loading.hidden = true
  if (files.transient) warnSave()
  // Give the menu a paint and a chance to navigate straight to the garage.
  introUntil = performance.now() + 180
  showPreviewProgress()
  requestAnimationFrame(frame)
}
