import { CHASSIS, AERO, FINISH, LIVERY, DECAL } from '../shared/styles.js'
import { equipped, abilities } from './abilities.js'
import { itemIcon } from './pickups.js'
import { COLORS, ITEMS } from '../shared/sim.js'
import { circuitPicker, circuitBar } from './circuit-picker.js'
import { trackFor } from '../shared/track.js'
import { CARS } from '../shared/models.js'
import { raceTime } from './records.js'
import { recap, trophyRoom } from './recap.js'
import { icon } from './icons.js'
import { soloMenu, rivalGuide, standingsPanel, confirmNewSeries } from './solo-menu.js'
import { preferencesPanel } from './preferences.js'
import './preferences.css'

export const models = Object.fromEntries(Object.entries(CARS).map(([key, p]) => [key, p.name]))
export const options = {
  model: models,
  chassis: CHASSIS,
  aero: AERO,
  finishStyle: FINISH,
  livery: LIVERY,
  decal: DECAL
}
const names = {
  model: 'Car',
  chassis: 'Chassis',
  aero: 'Aero',
  finishStyle: 'Finish',
  livery: 'Livery',
  decal: 'Sticker'
}
const el = id => document.getElementById(id)
const btn = (key, text, css = '') => `<button data-act="${key}" class="${css}">${text}</button>`
const square = (key, label, img = key) =>
  `<button class="square" title="${label}" aria-label="${label}" data-act="${key}">${icon(img)}</button>`
const arrow = (key, n) =>
  square(key + (n > 0 ? '+' : '-'), (n > 0 ? 'Next ' : 'Previous ') + names[key], n > 0 ? 'next' : 'prev')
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

export function home(driver) {
  main.innerHTML = `
  <section class="home">
    <h1><img src="/turbolido.svg" alt="Turbolido"></h1>
    <div class="edition"><i></i> World Racing Series <i></i></div>
    <nav>
      ${primary('solo', 'Single player')}
      ${btn('multi', icon('users') + '<span>Multiplayer</span>' + icon('next'), 'action')}
      ${btn('garage', icon('garage') + '<span>Garage</span>' + icon('next'), 'action')}
    </nav>
  </section>
  ${circuitBar(driver.track)}
  <aside class="spec">
    <div>${arrow('model', -1)}<h2>${models[driver.model]}<small>${CARS[driver.model].advantage}</small></h2>${arrow('model', 1)}</div>
    ${equipped(driver)}
  </aside>`
}

export function solo(track, level, saved, honours) {
  main.innerHTML = soloMenu(track, level, saved, honours)
}

export function garage(driver) {
  const rows = Object.entries(options)
    .map(
      ([key, o]) => `
    <div class="option"><label>${names[key]}</label>${arrow(key, -1)}
    ${btn(key + '+', o[driver[key]], 'val')}${arrow(key, 1)}</div>
    ${key === 'model' ? equipped(driver) : ''}`
    )
    .join('')
  main.innerHTML = `<section class="panel garage">${back}<h2>Garage</h2><div class="car-note">${models[driver.model]} &nbsp; / &nbsp; ${CARS[driver.model].advantage}</div>${rows}
    <div class="paint"><label>Paint</label>${COLORS.map(
      color =>
        `<button style="--paint:${color}" data-color="${color}" class="swatch ${driver.color === color ? 'chosen' : ''}" aria-label="Paint ${color}"></button>`
    ).join('')}
      <input aria-label="Custom paint" type="color" value="${driver.color}" id="color"></div>
    ${btn('home', 'Done ' + icon('go'), 'action hot')}
  </section>
  <div class="orbit">${icon('rotate')} Drag to rotate</div>`
}

export function friends(code = '', track) {
  main.innerHTML = `<section class="panel">${back}<h2>Multiplayer</h2>
    ${circuitBar(track)}
    ${primary('quick', 'Quick race')}
    <p>Race online on this circuit. Bots fill open spots.</p>
    ${btn('create', icon('users') + '<span>Create room</span>' + icon('next'), 'action')}
    <form id="join"><label for="code">Join a room</label>
      <div class="field"><input id="code" minlength="5" maxlength="5" required autocomplete="off" placeholder="Enter code" autocapitalize="characters">
      <button aria-label="Join room" class="square">${icon('go')}</button></div>
    </form></section>`
  el('code').value = code
}

export function lobby(room, id) {
  const host = id === room.players[0].id
  const drivers = room.players.map(
    p =>
      `<li style="--paint:${p.color}">${p.name} ${id === p.id ? '<b>You</b>' : ''}<small>${models[p.model ?? p.power]}</small></li>`
  )
  main.innerHTML = `<section class="panel">${back}<h2>${room.quick ? 'Quick race' : 'Race room'}</h2>
    ${circuitBar(room.track, host && !room.quick)}
    ${room.quick ? '<h3>Starting in <span id="wait"></span></h3>' : btn('copy', 'Code <b>' + room.code + '</b>' + icon('copy'), 'roomcode')}
    <ol>${drivers.join('')}</ol>
    <p>${room.players.length} / 8 racers ${room.reserved ? '· ' + room.reserved + ' reconnecting' : ''} · AI fills open spots</p>
    ${host ? primary('start', room.quick ? 'Start now' : 'Start race') : '<p>Waiting for the host to start</p>'}
    <p class="tip">Hold W to push. Steer with A / D, drift with Space, boost with Shift and use a pickup with E.</p>
  </section>`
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
        ['Shift', 'Boost'],
        ['Space', 'Drift'],
        ['E', 'Use pickup'],
        ['Esc', 'Pause / menu']
      ]
        .map(([k, v]) => `<div><kbd>${k}</kbd> ${v}</div>`)
        .join('')}</div>
      <p>Arrow keys also work. Hold drift and steer into a bend, then release for a burst. Look for cyan boost strips and jump yellow ramps to clear mud.</p>
      <p>Gamepad controls use the left stick or D-pad to steer, RT to push and LT to brake. Press A for boost, X to drift and B or a bumper to fire.</p>
      ${Object.entries(ITEMS)
        .map(
          ([k, o]) =>
            `<p class="book-item" style="--item:${o.color}">${itemIcon(k)}<span><b>${o.name}</b> ${o.description}</span></p>`
        )
        .join('')}
      <p>Watch for a double chirp and a rear warning. Steer away as it turns red, or use a shield, a jump or a pulse.</p>
      <p>Select the power under your car’s name to change how you earn speed. Single player lets you pause and choose rivals’ difficulty. In Multiplayer, Quick race matches open drivers and Create room starts a private race.</p></div>`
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
