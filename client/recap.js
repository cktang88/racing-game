import { asset } from './assets.js'
import { raceBest, raceTime } from './records.js'
import { lapsFor } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'
import { POWERS } from '../shared/powers.js'
import { CARS } from '../shared/models.js'
import { icon } from './icons.js'
import { LEVELS } from '../shared/rivals.js'
import { raceHighlight, winningMargin } from './race-highlights.js'
import './recap.css'

const tally = (label, value) => `<div><small>${label}</small><strong>${value}</strong></div>`

function classification(me, rows, track, session) {
  const cup = session?.cup
  const event = cup
    ? 'Round ' + cup.rounds.length + ' / ' + cup.order.length
    : session
      ? (me.oneLap ? '1 lap · ' : '') + LEVELS[session.difficulty].name
      : 'Multiplayer'
  const result = car =>
    car.finish != null
      ? raceTime(car.finish)
      : car.bot
        ? Math.ceil(Math.max(0, lapsFor(track, car) * track.length - car.s)) + ' m left'
        : 'DNF'
  return `<section class="classification">
    <header><h2>Finish order</h2><div>${track.name}<small>${event}</small></div></header>
    <ol aria-label="Finish order">${rows
      .map(
        c => `<li style="--paint:${c.color}"
        data-medal="${c.finish != null ? c.rank : 0}" class="${c === me ? 'mine' : ''}">
      <strong>${c.rank}</strong><span></span>${c === me ? '<b>You</b>' : c.bot || c.assisted ? '<b>AI</b>' : ''}<small>${result(c)}</small></li>`
      )
      .join('')}
    </ol>
  </section>`
}

export function recap(me, rows, track, record, session) {
  const { stats, rank, finish } = me
  const bestLap = Math.min(...stats.laps)
  const laps = lapsFor(track, me)
  const best = raceBest(record, me)
  const timing = Array.from({ length: laps }, (_, i) => {
    const t = stats.laps[i]
    const label = 'Lap ' + (i + 1)
    if (!t) return tally(label, '—')
    const split = me.oneLap ? raceTime(t, 2) : t.toFixed(2) + '<i>s</i>'
    return `<div class="split-time${t === bestLap ? ' quickest' : ''}" title="${label} · ${raceTime(t)}">
      <small>${label}</small><strong>${split}</strong></div>`
  }).join('')
  const podium = finish != null && rank <= 3
  const highlight = raceHighlight(me, rows, record, track.length, laps)
  const margin = winningMargin(me, rows)
  const title =
    me.assisted && finish != null
      ? 'Team finish'
      : finish == null
        ? 'Time expired'
        : rank === 1
          ? 'Victory'
          : rank === 2
            ? 'Second place'
            : rank === 3
              ? 'Third place'
              : 'Race complete'
  return `<header class="finish-banner" data-medal="${podium ? rank : 0}">
    <div class="place">${podium ? `<img alt="" width="280" height="240" src="${asset('/awards/' + rank + '.webp')}">` : ''}
      <b>${finish == null ? 'DNF' : 'P' + rank}</b></div>
    <div><h2>${title}${margin ? '<small> by ' + margin + '</small>' : ''}</h2><strong>${highlight}</strong></div>
    ${finish == null ? '' : `<div class="own-time"><small>Race time</small>${raceTime(finish)}</div>`}
  </header>
  ${classification(me, rows, track, session)}
  <aside class="recap sheet">
    <div class="build"><b>${CARS[me.model].name}</b><span>${icon(me.power)} ${POWERS[me.power].name}</span></div>
    <div class="numbers lap-times" style="--laps:${laps}">
      ${timing}
      ${tally(record.improved && !me.assisted ? 'New PB' : 'Best', best ? raceTime(best, 2) : '—')}
    </div>
    <div class="numbers race-stats">${[
      tally('Passes', stats.passes),
      tally('Hits', stats.hits),
      tally('Drifts', stats.drifts),
      tally('Jumps', stats.jumps),
      tally('Cuts', stats.cuts),
      tally('Blocks', stats.blocks)
    ].join('')}</div>
  </aside>`
}

export function trophyRoom(records) {
  let n = 0
  return `<div class="history"><h3>Circuit records</h3>${Object.entries(TRACKS)
    .map(([k, t]) => {
      const r = records[k]
      return `<article style="--color:${t.palette[0]}">
      <h4>0${++n} &nbsp; ${t.name}</h4>
      ${
        r.races
          ? `<div class="numbers">${tally('Wins', r.wins)}${tally('Podiums', r.podiums)}${tally('Races', r.races)}${tally('Passes', r.passes)}</div>
      <div class="numbers times">${tally('Best race', r.best ? raceTime(r.best) : '—')}${tally('Best lap', r.lap ? raceTime(r.lap) : '—')}${r.sprintBest ? tally('Best sprint', raceTime(r.sprintBest)) : ''}</div>`
          : `<span>${t.style} · ${(t.length / 1000).toFixed(2)} km</span>`
      }
    </article>`
    })
    .join('')}</div>`
}
