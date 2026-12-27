import { LEVELS, RIVALS } from '../shared/rivals.js'
import { championshipOrder, POINTS } from './solo.js'
import { trackFor } from '../shared/track.js'
import { POWERS } from '../shared/powers.js'
import { circuitBar } from './circuit-picker.js'
import { icon } from './icons.js'
import './solo.css'

const action = (key, label, symbol, primary = false) =>
  `<button class="action${primary ? ' hot' : ''}" data-act="${key}">${icon(symbol)}<span>${label}</span>${icon('go')}</button>`

export function soloMenu(track, level, saved, honours) {
  const next = saved && saved.order[saved.rounds.length]
  const wins = honours[level]
  return `<section class="panel solo-setup">
    <button data-act="home" class="back">${icon('back')} Back</button>
    <h2>Single player</h2>
    ${circuitBar(track)}
    <div class="select-level">
      <div class="field-title">Difficulty <button data-act="rivals">Meet the rivals ${icon('next')}</button></div>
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
    ${action('sprint', 'Single race', 'race', true)}
    ${action('series', 'World series', 'cup')}
    <p class="cup-note">Score the most points across all three circuits.${wins ? ` <strong>${LEVELS[level].name} titles &nbsp; ${wins}</strong>` : ''}</p>
    ${
      saved
        ? `<button class="resume-series" data-act="continue">
      <span>Continue · ${LEVELS[saved.difficulty].name} · Round ${saved.rounds.length + 1} / ${saved.order.length}
      <b>${trackFor(next).name}</b></span>${icon('go')}</button>`
        : ''
    }
  </section>`
}

export function rivalGuide() {
  return `<h2>The starting grid</h2>
  <div class="rival-grid" tabindex="0">${RIVALS.slice(1)
    .map(
      (driver, i) =>
        `<article style="--driver:${driver.color}">
      <div class="rival-car"><span>0${i + 2}</span><img src="/rivals/${i + 1}.webp" alt="" width="360" height="154"></div>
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
  const title = done ? (self === 1 ? 'Series champion' : 'Series complete') : 'Series standings'
  const circuit = cup.order[cup.rounds.length]
  return `<h2>${title}</h2>
    <h3>${LEVELS[cup.difficulty].name} &nbsp; / &nbsp; Round ${cup.rounds.length} of ${cup.order.length}
      <span>Overall &nbsp; P${self}</span></h3>
    <div class="series-table">
      <div><span></span><span>Driver</span>${cup.order.map(id => `<span title="${trackFor(id).name}">${id.slice(0, 3)}</span>`).join('')}<span>Pts</span></div>
      ${rows
        .map(
          (
            { slot, points, results },
            i
          ) => `<div class="${slot === 0 ? 'mine' : ''}" style="--paint:${cars[slot].color}">
      <strong>${i + 1}</strong><span>${slot === 0 ? 'You' : RIVALS[slot].name}</span>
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
