import { models, titles } from './builds.js'
import { garagePanel } from './garage-menu.js'
export { options, models } from './builds.js'
import { equipped, abilities } from './abilities.js'
import { itemIcon } from './pickups.js'
import { ITEMS } from '../shared/sim.js'
import { circuitPicker, circuitBar } from './circuit-picker.js'
import { trackFor } from '../shared/track.js'
import { CARS } from '../shared/models.js'
import { raceTime } from './records.js'
import { recap, trophyRoom } from './recap.js'
import { icon } from './icons.js'
import { soloMenu, rivalGuide, standingsPanel, confirmNewSeries } from './solo-menu.js'
import { preferencesPanel } from './preferences.js'
import './preferences.css'
import './paddock.css'
import { controls, initial, neighbor } from './gamepad.js'

const el = id => document.getElementById(id)
const btn = (key, text, css = '') => `<button data-act="${key}" class="${css}">${text}</button>`
const square = (key, label, img = key) =>
  `<button class="square" title="${label}" aria-label="${label}" data-act="${key}">${icon(img)}</button>`
const arrow = (key, n) =>
  square(key + (n > 0 ? '+' : '-'), (n > 0 ? 'Next ' : 'Previous ') + titles[key], n > 0 ? 'next' : 'prev')
const back = btn('home', icon('back') + ' Back', 'back')
const primary = (key, text, img = 'race') =>
  btn(key, icon(img) + '<span>' + text + '</span>' + icon('go'), 'action hot')
const main = el('menu')
const dialog = el('modal')
export function tools(driver, playing, muted, solo = false) {
  el('tools').innerHTML =
    (playing ? '' : btn('name', icon('helmet') + '<span></span>' + icon('pencil'), 'driver')) +
    square('sound', muted ? 'Enable sound' : 'Mute sound', muted ? 'mute' : 'volume') +
    (playing
      ? solo
        ? square('exit', 'Pause race', 'pause')
        : square('exit', 'Race menu', 'close')
      : square('settings', 'Settings') + square('help', 'How to play') + square('screen', 'Fullscreen'))
  if (!playing) el('tools').querySelector('span').textContent = driver.name
}

// Solid pictograms keep the three main choices legible on small screens.
const flags = `<svg viewBox="0 0 40 36" fill="currentColor" aria-hidden="true">
  <path d="M8 3h3L5 34H2zm5 1h26l-4 20H9zM12 5l-1 5h6l1-5zm12 0-1 5h6l1-5zm-7 5-1 6h6l1-6zm12 0-1 6h6l1-6zm-18 6-1 6h5l1-6zm11 0-1 6h6l1-6z" fill-rule="evenodd"/>
</svg>`
const helmets = `<svg viewBox="0 0 44 36" fill="currentColor" aria-hidden="true">
  <path d="M3 29C-2 16 6 6 16 6c6 0 11 4 13 10H16l3 7h10l-1 6zm18-8-1-3h10v3zM25 6c8-4 14 0 18 8H33l3 7h7l-1 6H31l1-7c1-4-2-11-7-14zm13 13-1-3h6v3z"/>
  <circle cx="11" cy="17" r="2.4" fill="var(--plate)"/>
</svg>`
const garageMark = `<svg viewBox="0 0 44 36" fill="currentColor" aria-hidden="true">
  <path d="M4 30V9L22 3l18 6v21h-3V11L22 6 7 11v19zm5-3v-5l3-3-2-1v-2h4l3-4h10l3 4h4v2l-2 1 3 3v5h-1v3h-5v-3H15v3h-5v-3zm6-8h14l-3-5h-8zm-3 2v3h7v-1zm20 0-7 2v1h7z" fill-rule="evenodd"/>
</svg>`

function mode(key, name, caption, symbol, hot = false) {
  return btn(
    key,
    `${symbol}<span>${name}<small>${caption}</small></span>${icon(hot ? 'go' : 'next')}`,
    'action' + (hot ? ' hot' : '')
  )
}

// A selection replaces its panel. Preserve keyboard position on that panel
// without moving focus into it from a dialog, tool, or native text field.
function present(markup) {
  const current = document.activeElement
  const focused = main.contains(current) && current.matches('button:focus-visible') && current.dataset.act
  main.innerHTML = markup
  if (focused) main.querySelector(`[data-act="${focused}"]`)?.focus()
}

const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }
document.addEventListener('keydown', e => {
  const view = document.body.dataset.view
  const step = direction[e.key]
  if (
    !step ||
    !el('loading').hidden ||
    !['home', 'solo', 'multi'].includes(view) ||
    dialog.open ||
    e.defaultPrevented ||
    e.altKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.metaKey ||
    e.isComposing ||
    e.target.isContentEditable ||
    !e.target.matches?.('body,button')
  )
    return
  const items = controls(document.body)
  const next = items.includes(e.target) ? neighbor(items, e.target, step) : initial(items, view)
  if (!next) return
  e.preventDefault()
  next.focus({ preventScroll: true })
  next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
})

export function home(driver) {
  present(`<section class="home">
    <h1><img src="/turbolido.svg" alt="Turbolido"><span class="edition">World Racing Series</span></h1>
    <nav aria-label="Race modes and garage">
      ${mode('solo', 'Single player', 'Single race · World series', flags, true)}
      ${mode('multi', 'Multiplayer', 'Quick race · Private rooms', helmets)}
      ${mode('garage', 'Garage', 'Bodywork · Paint · Livery', garageMark)}
    </nav>
  </section>
  <aside class="spec" aria-label="Race setup">
    ${circuitBar(driver.track)}
    <div class="model-pick">${arrow('model', -1)}<h2 aria-live="polite">${models[driver.model]}<small>${CARS[driver.model].advantage}</small></h2>${arrow('model', 1)}</div>
    ${equipped(driver)}
  </aside>`)
}

export function solo(track, level, saved, honours) {
  present(soloMenu(track, level, saved, honours))
}

export function garage(driver, state, slots) {
  main.innerHTML = garagePanel(driver, state, slots)
}

export function friends(code = '', track) {
  present(`<section class="panel paddock online">
    <header>${back}<h2>Multiplayer</h2></header>
    ${circuitBar(track)}
    <div class="race-choice">
      ${mode('quick', 'Quick race', 'Find drivers on this circuit', flags, true)}
      <p>Up to eight drivers. Bots fill open spots.</p>
    </div>
    <div class="private">
      ${mode('create', 'Create room', 'Invite friends with a link or code', helmets)}
      <form id="join"><label for="code">Join a room</label>
        <div class="field"><input id="code" minlength="5" maxlength="5" required autocomplete="off" placeholder="Enter code" autocapitalize="characters" spellcheck="false">
        <button aria-label="Join room" class="square">${icon('go')}</button></div>
      </form>
    </div>
  </section>`)
  el('code').value = code
}

export function lobby(room, id) {
  const host = id === room.players[0].id
  const drivers = room.players.map(
    (p, i) => `<li style="--paint:${p.color}" class="${id === p.id ? 'self' : ''}">
    <strong>0${i + 1}</strong><span></span>${id === p.id ? '<b>You</b>' : ''}${i === 0 ? '<b>Host</b>' : ''}
    <small>${models[p.model ?? p.power]}</small></li>`
  )
  present(`<section class="panel paddock race-room">
    <header>${back}<h2>${room.quick ? 'Quick race' : 'Race room'}</h2></header>
    ${circuitBar(room.track, host && !room.quick)}
    ${room.quick ? '<h3>Starting in <span id="wait"></span> s</h3>' : btn('copy', 'Code <b>' + room.code + '</b><span>Copy link</span>' + icon('copy'), 'roomcode')}
    <div class="entrants">
      <p>${room.players.length} / 8 drivers ${room.reserved ? '· ' + room.reserved + ' reconnecting' : '· AI fills open spots'}</p>
      <ol class="book" aria-label="Drivers in this room" tabindex="0">${drivers.join('')}</ol>
    </div>
    ${host ? primary('start', room.quick ? 'Start now' : 'Start race') : '<p class="standby">Waiting for the host to start</p>'}
    <p class="grid-tip">Hold Boost and Drift together. Turn in, then straighten for a burst.</p>
  </section>`)
  main.querySelectorAll('li span').forEach((label, i) => {
    label.textContent = room.players[i].name
  })
}

export function results(cars, id, host, records, session) {
  const track = trackFor(cars[0].track)
  const rows = [...cars].sort((a, b) => a.rank - b.rank)
  const self = cars.find(c => c.id === id)
  main.innerHTML = `<div class="finish-layout"><section class="panel results">${back}
    <h2>Finish order</h2><h3>${track.name}</h3>
    <ol>${rows
      .map(
        c => `<li style="--paint:${c.color}" class="${c.id === id ? 'mine' : ''}">
     <strong>${c.rank}</strong> <span>${c.name}</span> ${c.bot ? '<b>AI</b>' : id === c.id ? '<b>You</b>' : ''} <small>${c.finish != null ? raceTime(c.finish) : c.bot ? Math.ceil(Math.max(0, 2 * track.length - c.s)) + ' m left' : 'DNF'}</small></li>`
      )
      .join('')}</ol>
    ${session ? (session.cup ? primary('standings', 'Series standings', 'cup') : primary('restart', 'Race again')) : host === id ? primary('again', 'Rematch lobby') : '<p>Waiting for host to restart</p>'}
  </section>${recap(self, records[track.id])}</div>`
}

export function modal(key, driver, room, records, setup, muted, session) {
  dialog.dataset.screen = key
  dialog.innerHTML =
    square('close', 'Close') +
    {
      rivals: rivalGuide,
      standings: () => standingsPanel(session.cup, session.race.cars),
      replaceSeries: () => confirmNewSeries(session),
      pause:
        () => `<h2>Race paused</h2><p>${trackFor(session.race.track).name}${session.cup ? ' · Round ' + (session.cup.rounds.length + 1) + ' / ' + session.cup.order.length : ''}</p>
        ${primary('close', 'Resume')}${btn('settings', 'Settings', 'action')}${btn('restart', 'Restart race', 'action')}${btn('leave', 'Leave race', 'action')}`,
      settings: () =>
        preferencesPanel(setup, muted, document.body.dataset.renderer, document.body.dataset.adapter),
      abilities: () => abilities(driver, models[driver.model]),
      circuits: () => circuitPicker(room?.track ?? driver.track, records),
      name: () =>
        `<form id="rename"><h2>Driver name</h2><div class="field"><input id="alias" maxlength="14" required autocomplete="nickname" aria-label="Driver name"><button class="square" aria-label="Save name">${icon('go')}</button></div></form>${trophyRoom(records)}`,
      exit: () =>
        `<h2>Leave race?</h2><p>The race will continue with a bot driving your car.</p>${btn('close', 'Keep racing', 'action hot')}${btn('settings', 'Settings', 'action')}${btn('leave', 'Leave race', 'action')}`,
      help: () => `<h2>How to race</h2><div class="book" tabindex="0">
      <p>Your car accelerates automatically. <span class="touch-note">Touch drivers have full throttle. Hold a direction, tap Item to fire or hold Boost to pass.</span> Cut inside, slipstream behind a rival, then boost past.</p>
      <div class="bindings">${[
        ['A / D', 'Steer'],
        ['W / S', 'Push / brake'],
        ['Shift', setup?.pairDrift ? 'Boost + Drift' : 'Boost'],
        ['Space', 'Drift'],
        ['E', 'Use pickup'],
        ['Esc', 'Pause / menu']
      ]
        .map(([k, v]) => `<div><kbd>${k}</kbd> ${v}</div>`)
        .join('')}</div>
      <p>Arrow keys also work. Hold Boost and Drift together. Turn into a bend, then straighten for a burst. To use one button, choose <b>Boost + Drift</b> in Settings.</p>
      <p>Follow cyan strips for speed. Take yellow ramps to clear mud and standing water.</p>
      <p>Gamepad controls use the left stick or D-pad to steer, RT to push and LT to brake. Press A for boost, X to drift and B or a bumper to fire.</p>
      ${Object.entries(ITEMS)
        .map(
          ([k, o]) =>
            `<p class="book-item" style="--item:${o.color}">${itemIcon(k)}<span><b>${o.name}</b> ${o.description}</span></p>`
        )
        .join('')}
      <p>Watch for a double chirp and a rear warning. Steer away as it turns red, or use a shield, a jump or a pulse.</p>
      <p>Select the power next to your car’s name to change how you earn speed. Single player lets you pause and choose rivals’ difficulty. In Multiplayer, Quick race matches open drivers and Create room starts a private race.</p></div>`
    }[key]()
  dialog.setAttribute('aria-labelledby', 'modal-title')
  dialog.querySelector('h2').id = 'modal-title'
  dialog.showModal()
  if (key === 'circuits' || key === 'abilities') dialog.querySelector('[aria-pressed=true]')?.focus()
  if (key === 'name') {
    el('alias').value = driver.name
    el('alias').select()
  }
}
