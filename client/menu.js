import { keyboardPanel, raceKeys } from './keyboard.js'
import { asset, embedded } from './assets.js'
import { models, titles } from './builds.js'
import { garagePanel } from './garage-menu.js'
export { options, models } from './builds.js'
import { equipped, abilities, powerPreview } from './abilities.js'
import { itemIcon } from './pickups.js'
import { ITEMS, RACE_ITEMS } from '../shared/items.js'
import { circuitPicker, circuitBar } from './circuit-picker.js'
import { trackFor } from '../shared/track.js'
import { LEVELS, RIVALS } from '../shared/rivals.js'
import { CARS } from '../shared/models.js'
import { POWERS, powerFor } from '../shared/powers.js'
import { recap, trophyRoom } from './recap.js'
import { icon } from './icons.js'
import { anotherRace, soloMenu, rivalGuide, standingsPanel, confirmNewSeries } from './solo-menu.js'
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
export function saveStatus(label) {
  const transient = document.body.dataset.storage === 'tab'
  label.title = transient
    ? 'Driver · Progress in this tab only. Export your save.'
    : 'Driver · Name, records and saves'
  label.setAttribute('aria-label', label.title + ' · ' + label.querySelector('span').textContent)
}
export function tools(driver, playing, muted, solo = false) {
  el('tools').innerHTML =
    (playing ? '' : btn('name', icon('helmet') + '<span></span>' + icon('pencil'), 'driver')) +
    square('sound', muted ? 'Enable sound' : 'Mute sound', muted ? 'mute' : 'volume') +
    (playing
      ? solo
        ? square('exit', 'Pause race', 'pause')
        : square('exit', 'Race menu', 'close')
      : square('settings', 'Settings') + square('help', 'How to play') + square('screen', 'Fullscreen'))
  if (!playing) {
    el('tools').querySelector('span').textContent = driver.name
    saveStatus(el('tools').querySelector('.driver'))
  }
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
  const picker =
    dialog.open &&
    ['abilities', 'circuits', 'pause', 'exit', 'replaceSeries', 'standings', 'rivals', 'keyboard'].includes(
      dialog.dataset.screen
    )
  if (
    !step ||
    !el('loading').hidden ||
    (!picker &&
      !['home', 'solo', 'multi', 'results', 'garage'].includes(view) &&
      !(view === 'lobby' && Math.abs(step) === 2 && e.target.matches?.('[data-entrant]'))) ||
    (dialog.open && !picker) ||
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
  const items = controls(picker ? dialog : document.body)
  const next = items.includes(e.target)
    ? neighbor(items, e.target, step)
    : initial(items, picker ? dialog.dataset.screen : view)
  if (!next && !picker && !e.target.dataset.entrant) return
  e.preventDefault()
  if (!next) return
  next.focus({ preventScroll: true })
  next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
})

export function home(driver) {
  present(`<section class="home">
    <h1><img src="${asset('/turbolido.svg')}" alt="Turbolido"><span class="edition">World Racing Series</span></h1>
    <nav aria-label="Race modes and garage">
      ${mode('solo', 'Single player', 'Sprint · Race · Series · Tutorial', flags, true)}
      ${embedded ? mode('rivals', 'Starting grid', 'Meet the seven rivals', helmets) : mode('multi', 'Multiplayer', 'Quick race · Private rooms', helmets)}
      ${mode('garage', 'Garage', 'Bodywork · Paint · Livery', garageMark)}
    </nav>
  </section>
  <aside class="spec" aria-label="Race setup">
    ${circuitBar(driver.track, { perLap: true })}
    <div class="model-pick">${arrow('model', -1)}<h2 aria-live="polite">${models[driver.model]}<small>${CARS[driver.model].advantage}</small></h2>${arrow('model', 1)}</div>
    ${equipped(driver)}
  </aside>`)
}

export function solo(track, level, saved, honours) {
  present(soloMenu(track, level, saved, honours))
}

export function garage(driver, state, slots, inRoom) {
  main.innerHTML = garagePanel(driver, state, slots, inRoom)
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

export function inspectEntrant(room, selected) {
  const driver = room.players.find(p => p.id === selected) ?? room.players[0]
  const power = powerFor(driver)
  const caption = main.querySelector('.grid-power')
  caption.innerHTML = `<b></b>${icon(power)}<strong>${POWERS[power].name}</strong><span>${POWERS[power].description}</span>`
  caption.querySelector('b').textContent = driver.name
  for (const button of main.querySelectorAll('[data-entrant]:not([data-bot])'))
    button.setAttribute('aria-pressed', String(button.dataset.entrant === driver.id))
}

// Text and colour both change, so the rating never relies on colour alone.
export function pings(room) {
  for (const label of main.querySelectorAll('.entrants .ping')) {
    const ms = room.pings?.[label.parentNode.dataset.entrant]
    label.hidden = ms == null
    if (ms == null) continue
    label.textContent = ms + ' ms'
    label.dataset.rating = ms < 80 ? 'good' : ms < 160 ? 'fair' : 'poor'
    label.title = 'Ping to the race server'
  }
}

export function lobby(room, id, selected = id) {
  const previous = document.activeElement?.dataset.entrant
  const scroll = main.querySelector('.entrants ol')?.scrollTop ?? 0
  const count = room.players.length
  const host = id === room.players[0].id
  const fill = room.fillBots !== false
  const toggle =
    host && !room.quick && typeof room.fillBots === 'boolean'
      ? `<button class="bot-fill" data-act="fillBots" role="switch" aria-label="Fill empty seats with bots" aria-checked="${fill}">Bots <strong>${fill ? 'On' : 'Off'}</strong></button>`
      : ''
  const status = room.reserved
    ? room.reserved + ' reconnecting'
    : !fill
      ? 'Players only'
      : count === 8
        ? 'Full grid'
        : host && !room.quick && room.botLevels
          ? 'Select a bot to set its level'
          : 'Bots fill open spots'
  const drivers = room.players.map(
    (p, i) => `<li style="--paint:${p.color}" class="${id === p.id ? 'self' : ''}">
    <button ${count === 1 ? 'disabled' : ''}>
    <strong>0${i + 1}</strong><span></span>${id === p.id ? '<b>You</b>' : ''}${i === 0 ? '<b>Host</b>' : ''}
    <em class="ping" hidden></em><small>${models[p.model ?? p.power]}</small></button></li>`
  )
  // Reconnecting drivers hold the slots right after the drivers present.
  const taken = count + (room.reserved || 0)
  const bots = !fill || room.quick || !room.botLevels ? [] : RIVALS.slice(taken).map((rival, i) => {
    const slot = taken + i
    const level = room.botLevels[slot]
    const { name } = LEVELS[level]
    const pips = '<i></i>'.repeat(Object.keys(LEVELS).indexOf(level) + 1)
    return `<li style="--paint:${rival.color}" class="bot">
    <button data-entrant="bot${slot}" data-bot="${slot}" aria-label="${rival.name}, bot level ${name}${host ? '. Change level' : ''}" ${host ? '' : 'disabled'}>
    <strong>0${slot + 1}</strong><span>${rival.name}</span><b>Bot</b>
    <small><em aria-hidden="true">${pips}</em>${name}${host ? icon('next') : ''}</small></button></li>`
  })
  present(`<section class="panel paddock race-room">
    <header>${back}<h2>${room.rematch ? 'Rematch lobby' : room.quick ? 'Quick race' : 'Race room'}</h2></header>
    ${circuitBar(room.track, { editable: host && !room.quick, rematch: room.rematch })}
    ${room.quick ? '<h3>Starting in <span id="wait"></span> s</h3>' : `<div class="invite-row">${btn('copy', 'Code <b>' + room.code + '</b><span>Copy link</span>' + icon('copy'), 'roomcode')}${toggle}</div>`}
    <div class="entrants">
      <p>${count} / 8 · ${status}${btn('garage', icon('garage') + 'Edit car', 'edit-car')}</p>
      <ol class="book" aria-label="Drivers in this room">${drivers.concat(bots).join('')}</ol>
    </div>
    ${host ? primary('start', room.quick ? 'Start now' : 'Start race') : '<p class="standby">Waiting for the host to start</p>'}
    <p class="grid-tip">Select a driver to inspect their car. Edits are shared live.</p>
  </section><aside class="grid-power" aria-live="polite" ${count === 1 ? 'hidden' : ''}></aside>`)
  const list = main.querySelector('.entrants ol')
  list.querySelectorAll('button:not([data-bot])').forEach((button, i) => {
    button.dataset.entrant = room.players[i].id
    button.querySelector('span').textContent = room.players[i].name
  })
  pings(room)
  inspectEntrant(room, selected)
  list.scrollTop = scroll
  if (previous) {
    const focus = [...list.querySelectorAll('button:enabled')].find(b => b.dataset.entrant === previous)
    const next =
      focus ??
      list.querySelector('button[aria-pressed=true]:enabled') ??
      main.querySelector('[data-act=start]')
    next?.focus({ preventScroll: true })
    next?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }
}

export function results(cars, id, host, records, session, replay = false) {
  const track = trackFor(cars[0].track)
  const rows = [...cars].sort((a, b) => a.rank - b.rank)
  const me = rows.find(c => c.id === id)
  const next = session
    ? session.cup
      ? primary('standings', 'Series standings', 'cup')
      : anotherRace(me)
    : host === id
      ? primary('again', 'Rematch lobby')
      : '<p>Waiting for <b></b> to open the lobby</p>'
  present(`<div class="finish-layout"><section class="results">
    ${btn('home', icon('back') + (session ? 'Main menu' : 'Leave room'), 'back')}
    ${replay ? btn('replay', icon('replay') + 'Replay', 'view-replay') : ''}
    ${recap(me, rows, track, records[track.id], session)}
    <footer class="finish-action">${next}</footer>
  </section></div>`)
  main.querySelectorAll('.results li span').forEach((label, i) => {
    label.textContent = rows[i].name
  })
  const waiting = main.querySelector('.finish-action b')
  if (waiting) waiting.textContent = rows.find(c => c.id === host)?.name || 'the host'
}

function savePanel() {
  const allow = ['solo', 'home'].includes(document.body.dataset.view)
  const status =
    document.body.dataset.storage === 'tab'
      ? '<strong>This tab only</strong> · Export before closing.'
      : 'Saved in this browser'
  return `<div class="driver-files">
    <p>${status}</p>
    <div>
      <button data-act="export-save">${icon('export')} Export save</button>
      ${
        allow
          ? `<button data-act="load-save" id="load-save">${icon('import')} Load save</button>
      <input id="save-file" aria-label="Load save" type="file" accept=".json,application/json" hidden>`
          : ''
      }
    </div>
    <small role="alert" id="save-error"></small>
    ${allow ? '' : '<small>Load a save from Home or Single player.</small>'}
  </div>`
}
function confirmRestore(save) {
  const races = Object.values(save.records).reduce((sum, r) => sum + r.races, 0)
  const cup = save.series
  const round = cup && cup.rounds.length
  return `<h2>Load save?</h2>
    <div class="driver-preview">
      <strong></strong>
      <span>${CARS[save.driver.model].name} · ${races} ${races === 1 ? 'race' : 'races'} · ${save.slots.filter(Boolean).length} / 4 slots</span>
      <b>${cup ? 'Round ' + (round + 1) + ' · ' + trackFor(cup.order[round]).name : 'No series in progress'}</b>
    </div>
    <p>This replaces your driver, garage, records, titles and series. Controls and sound settings stay on this device.</p>
    <div class="restore-actions">${primary('close', 'Keep current', 'back')}
    ${btn('restore', icon('import') + '<span>Replace save</span>' + icon('go'), 'action')}</div>`
}
export function modal(key, driver, room, records, setup, muted, session) {
  dialog.dataset.screen = key
  dialog.innerHTML =
    square('close', 'Close') +
    {
      rivals: rivalGuide,
      standings: () => standingsPanel(session.cup, session.race.cars),
      replaceSeries: () => confirmNewSeries(session),
      restore: () => confirmRestore(session),
      pause: () =>
        session.training
          ? `<h2>Tutorial paused</h2><p>Costa Lido · Practice only</p>
        ${primary('close', 'Resume')}${btn('settings', 'Settings', 'action')}${btn('training-again', 'Restart tutorial', 'action')}${btn('training-exit', 'Leave tutorial', 'action')}`
          : `<h2>${session.race.oneLap ? 'Sprint' : 'Race'} paused</h2><p>${trackFor(session.race.track).name}${session.cup ? ' · Round ' + (session.cup.rounds.length + 1) + ' / ' + session.cup.order.length : ''}</p>
        ${primary('close', 'Resume')}${btn('settings', 'Settings', 'action')}${btn('help', 'How to race', 'action')}${btn('restart', session.race.oneLap ? 'Restart sprint' : 'Restart race', 'action')}${btn('leave', 'Leave race', 'action')}`,
      keyboard: keyboardPanel,
      settings: () =>
        preferencesPanel(setup, muted, document.body.dataset.renderer, document.body.dataset.adapter, session,
          document.body.dataset.gpuName, document.body.dataset.graphicsReason),
      abilities: () => abilities(driver, models[driver.model]),
      circuits: () =>
        circuitPicker(room?.track ?? driver.track, records, {
          perLap: ['solo', 'home'].includes(document.body.dataset.view)
        }),
      name: () =>
        `<form id="rename"><h2>Driver name</h2><div class="field"><input id="alias" maxlength="14" required autocomplete="nickname" aria-label="Driver name"><button class="square" aria-label="Save name">${icon('go')}</button></div></form>${savePanel()}${trophyRoom(records)}`,
      exit: () =>
        `<h2>Leave race?</h2><p>The race will continue with a bot driving your car.</p>${btn('close', 'Keep racing', 'action hot')}${btn('settings', 'Settings', 'action')}${btn('leave', 'Leave race', 'action')}`,
      help: () => `<h2>How to race</h2><div class="book" tabindex="0">
      ${['solo', 'home'].includes(document.body.dataset.view) ? primary('training', 'Start drift tutorial', 'flow') : ''}
      <p>Hold <b data-legend="gas"></b>, <b>↑</b> or <b>RT</b> to accelerate. Release to coast. Steer through bends. <span class="touch-note">Touch anywhere on the left half and drag sideways to steer. Move it farther for a tighter turn. Lift to straighten. Hold Gas and slide onto Drift or Boost without lifting. Slide back to Gas to release. Tap Item to fire.</span> </p>
      <p><b>Slipstream</b> · Drive right behind another car, up to about 30 m back. It blocks the wind, so your boost tank fills up to 4 times faster. Then pull out and boost past.</p>
      <div class="bindings">${[
        ['left right', 'Steer'],
        ['gas brake', 'Full throttle / brake'],
        ['boost', setup?.pairDrift ? 'Boost + Drift' : 'Boost'],
        ['drift', 'Drift'],
        ['use', 'Use pickup'],
        ['pause', 'Pause / menu']
      ]
        .map(([k, v]) => `<div><kbd data-legend="${k}"></kbd> ${v}</div>`)
        .join('')}</div>
      <p><b>Drift through a bend</b> · Go at least 60 km/h and steer into the turn while holding <b data-legend="drift"></b>, gamepad <b>X</b> or touch <b>Drift</b>. When it says <b>Drift ready</b>, let go to get free boost. The longer you drift, the more you get, up to <b>Max drift</b>.</p>
      <p><b>Boost ready</b> lights up at 15%. Hold <b data-legend="boost"></b>, gamepad <b>A</b> or touch <b>Boost</b> to use up your boost tank. The percentage shows what is left. In Settings, <b>Hold both</b> pairs Boost with Drift. Choose <b>Tap both</b> to hold them until your next tap.</p>
      <p>Arrow keys also work. Enter fires your pickup. Use <b>Settings → Edit race keys</b> to change your keys.</p>
      <p>Drive along the blue arrows to gain up to <b>+40 km/h</b> and <b>3 seconds</b> of free boost. Yellow ramps jump you over mud and water.</p>
      <p>Equip <b>Shiftgate</b> to swap places with the car ahead. Get within 30 m behind it, then press <b data-legend="swap"></b>, controller <b>Y</b> or tap the lit power badge. Stay behind it until you swap. To stop a swap on you, change lanes, jump or use a shield. Nobody can swap in the last 60 m.</p>
      <p>Gamepad controls use the left stick or D-pad to steer, RT to push and LT to brake. Press A for boost, X to drift and B or a bumper to fire.</p>
      ${RACE_ITEMS.map(k => [k, ITEMS[k]])
        .map(
          ([k, o]) =>
            `<p class="book-item" style="--item:${o.color}">${itemIcon(k)}<span><b>${o.name}</b> ${o.description}</span></p>`
        )
        .join('')}
      <p>Watch for a double chirp and a rear warning. Steer away as it turns red, or use a shield, a jump or a pulse.</p>
      <p>Select the power next to your car’s name to change how you earn speed. Single player lets you pause and choose rivals’ difficulty.${embedded ? '' : ' In Multiplayer, Quick race matches open drivers and Create room starts a private race.'}</p></div>`
    }[key]()
  dialog.setAttribute('aria-labelledby', 'modal-title')
  dialog.querySelector('h2').id = 'modal-title'
  if (key === 'help') {
    const keys = { ...raceKeys(setup), pause: 'Esc' }
    for (const el of dialog.querySelectorAll('[data-legend]'))
      el.textContent = el.dataset.legend
        .split(' ')
        .map(k => keys[k])
        .join(' / ')
  }
  if (key === 'abilities') powerPreview(dialog, raceKeys(setup).swap)
  if (key === 'restore') dialog.querySelector('.driver-preview strong').textContent = session.driver.name
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  if (key === 'restore') dialog.querySelector('.action[data-act="close"]').focus({ preventScroll: true })
  if (key === 'circuits' || key === 'abilities') dialog.querySelector('[aria-pressed=true]')?.focus()
  if (key === 'name') {
    el('alias').value = driver.name
    el('alias').select()
  }
}
