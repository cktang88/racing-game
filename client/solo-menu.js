import { asset } from './assets.js'
import { LEVELS, RIVALS } from '../shared/rivals.js'
import { championshipOrder, nextCircuit, POINTS } from './solo.js'
import { trackFor } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
import { POWERS } from '../shared/powers.js'
import { circuitBar } from './circuit-picker.js'
import { icon } from './icons.js'
import './solo.css'

const action = (key, label, symbol, primary = false) =>
  `<button class="action${primary ? ' hot' : ''}" data-act="${key}">${icon(symbol)}<span>${label}</span>${icon('go')}</button>`

export function anotherRace(me) {
  const next = nextCircuit(me.track)
  return `<div class="finish-choices">
    <button data-act="restart" class="action hot">${icon('race')}<span>${me.oneLap ? 'Sprint' : 'Race'} again</span></button>
    <button data-act="next-circuit" class="action"><span>Next circuit<small>${next.name}</small></span>${icon('next')}</button>
  </div>`
}

export function soloMenu(track, level, saved, honours) {
  const course = trackFor(track)
  const next = saved && saved.order[saved.rounds.length]
  const wins = honours[level]
  return `<section class="panel paddock solo-setup">
    <header><button data-act="home" class="back">${icon('back')} Back</button><h2>Single player</h2></header>
    ${circuitBar(track, { perLap: true })}
    <div class="solo-guides">
    <button class="meet-rivals drive-school" data-act="training">
      <span><small>Slow motion</small>Drift tutorial</span>${icon('flow')}
    </button>
    <button class="meet-rivals" data-act="rivals">
      <span><small>Starting grid</small>${RIVALS.length - 1} AI rivals</span>
      <span class="rival-photos">${[2, 5, 1].map(n => `<img src="${asset('/rivals/' + n + '.webp')}" alt="" width="360" height="154">`).join('')}</span>
      ${icon('next')}
    </button>
    </div>
    <div class="select-level">
      <div class="field-title">Difficulty ${wins ? `<strong>${icon('cup')} ${LEVELS[level].name} titles &nbsp; ${wins}</strong>` : ''}</div>
      <div class="difficulty" role="group" aria-label="Opponent difficulty">
        ${Object.entries(LEVELS)
          .map(
            ([key, item], i) => `<button data-level="${key}" aria-pressed="${key === level}">
          <span>${'<i></i>'.repeat(i + 1)}</span>${item.name}
        </button>`
          )
          .join('')}
      </div>
      <p class="season-line" aria-live="polite">${LEVELS[level].description}</p>
    </div>
    <div class="events">
    <div class="race-lengths">
      <button class="action hot" data-act="sprint">${icon('race')}<span>Full race<small>${lapsFor(course)} laps · 3–6 min</small></span>${icon('go')}</button>
      <button class="action" data-act="one-lap"><span>1 lap sprint<small>1–2 min</small></span>${icon('go')}</button>
    </div>
    ${action('series', saved ? 'New world series' : 'World series', 'cup')}
    <p class="cup-note">Score the most points across six circuits.</p>
    ${
      saved
        ? `<button class="resume-series" data-act="continue">
      <span>Continue · ${LEVELS[saved.difficulty].name} · Round ${saved.rounds.length + 1} / ${saved.order.length}
      <b>${trackFor(next).name} <em class="transient-series">This tab only</em></b></span>${icon('go')}</button>`
        : ''
    }
    </div>
  </section>`
}

export function rivalGuide() {
  return `<h2>The starting grid</h2>
  <div class="rival-grid book" tabindex="0" role="region" aria-label="Seven AI rivals and their powers">${RIVALS.slice(
    1
  )
    .map(
      (driver, i) =>
        `<article style="--driver:${driver.color}">
      <div class="rival-car"><span>0${i + 2}</span><img src="${asset('/rivals/' + (i + 1) + '.webp')}" alt="" width="360" height="154"></div>
      <div><strong>${driver.name}</strong><b>${driver.title}</b><p>${driver.description}</p></div>
      <span class="rival-trait">${icon(driver.power)} ${POWERS[driver.power].name}</span>
    </article>`
    )
    .join('')}</div>`
}

export function standingsPanel(cup, cars) {
  const rows = championshipOrder(cup)
  const done = cup.rounds.length === cup.order.length
  const self = rows.findIndex(row => !row.slot) + 1
  const circuit = cup.order[cup.rounds.length]
  const name = slot => (slot === 0 ? 'You' : RIVALS[slot].name)
  const [winner] = rows
  const heading = done
    ? `<div class="series-winner">
        <img src="${asset('/awards/1.webp')}" width="280" height="240" alt="">
        <h2><span>Series champion</span>
        ${name(winner.slot)} <small>${winner.points} pts</small></h2>
      </div>`
    : '<h2>Series standings</h2>'
  return `${heading}
    <h3><span>${LEVELS[cup.difficulty].name} · Round ${cup.rounds.length}/${cup.order.length}</span>
      <span>Overall P${self}</span></h3>
    <div class="series-table" style="--rounds:${cup.order.length}">
      <div><span></span><span>Driver</span>${cup.order.map(id => `<span title="${trackFor(id).name}">${id.slice(0, 3)}</span>`).join('')}<span>Pts</span></div>
      ${rows
        .map(
          (
            { slot, points, results },
            i
          ) => `<div class="${slot === 0 ? 'mine' : ''}" data-medal="${i + 1}" style="--paint:${cars[slot].color}">
      <strong>${i + 1}</strong><span>${name(slot)}</span>
      ${cup.order.map((_, j) => `<span>${results[j] ? (results[j].time === null ? 'DNF' : 'P' + results[j].rank) : '–'}</span>`).join('')}
      <b>${points}</b></div>`
        )
        .join('')}
    </div>
    <p>Points per finish &nbsp; ${POINTS.join(' · ')}. Ties compare wins, seconds and each lower place, then total time and final-round order.</p>
    ${done ? action('solo-home', 'Single player', 'cup', true) : action('continue', 'Next · ' + trackFor(circuit).name, 'race', true)}`
}

export function confirmNewSeries(cup) {
  return `<h2>New series?</h2><p>This replaces your ${LEVELS[cup.difficulty].name} series, saved after round ${cup.rounds.length} of ${cup.order.length}.</p>
    ${action('continue', 'Keep racing', 'race', true)}
    ${action('replace', 'Start new series', 'cup')}`
}
