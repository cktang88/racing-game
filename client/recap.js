import { raceTime } from './records.js'
import { TRACKS } from '../shared/track.js'
import { POWERS } from '../shared/powers.js'
import { CARS } from '../shared/models.js'
import { icon } from './icons.js'
import './recap.css'

const tally = (label, value) => `<div><small>${label}</small><strong>${value}</strong></div>`
export function recap(me, record) {
  const { stats, rank, finish } = me
  const highlight = !finish ? 'Time expired' : rank === 1 ? 'Victory' : rank <= 3 ? 'Podium' : 'Race complete'
  const laps = stats.laps.map((time, i) => tally('Lap ' + (i + 1), raceTime(time)))
  return `<aside class="recap">
    <div class="summary">
      <div class="place"><b>${finish ? 'P' + rank : 'DNF'}</b><span>${highlight}</span></div>
      <div class="sheet">
       <div class="build">${CARS[me.model].name} ${icon(me.power)} ${POWERS[me.power].name}</div>
       <div class="numbers lap-times">${laps.join('')}${record.best ? tally(record.improved ? 'New best' : 'Personal best', raceTime(record.best)) : ''}</div>
       <div class="numbers race-stats">${[
         tally('Passes', stats.passes),
         tally('Hits', stats.hits),
         tally('Drifts', stats.drifts),
         tally('Jumps', stats.jumps),
         tally('Cuts', stats.cuts),
         tally('Blocks', stats.blocks)
       ].join('')}</div>
      </div>
    </div>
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
      <div class="numbers times">${tally('Best race', r.best ? raceTime(r.best) : '—')}${tally('Best lap', r.lap ? raceTime(r.lap) : '—')}</div>`
          : `<span>${t.style} · ${(t.length / 1000).toFixed(2)} km</span>`
      }
    </article>`
    })
    .join('')}<p>Saved on this device</p></div>`
}
