import { asset } from './assets.js'
import { lapsFor } from '../shared/tuning.js'
import { TRACKS, trackFor } from '../shared/track.js'
import { raceTime } from './records.js'
import { icon } from './icons.js'
import { circuits } from '../shared/circuits.js'
import { circuitSketch } from './circuit-sketch.js'
import './circuit-picker.css'

const sketches = typeof __CIRCUIT_SKETCHES__ === 'undefined' ? {} : __CIRCUIT_SKETCHES__
function outline(track) {
  const { view, route, branches, start } = (sketches[track.id] ??= circuitSketch(track))
  return `<svg aria-hidden="true" class="silhouette" viewBox="${view}" fill="none" stroke-linejoin="round">
    <path d="${route}" stroke="#fff" stroke-width="17"/>
    <path d="${branches}" stroke="var(--ice)" stroke-width="10"/>
    <circle cx="${start[0]}" cy="${start[1]}" r="22" fill="var(--hot)" stroke="white" stroke-width="8"/>
 </svg>`
}

function venue(t) {
  return `style="--ice:${t.palette[0]};--pic:url('${asset('/circuits/' + t.id + '.webp')}')"`
}

export function circuitBar(id, { editable = true, rematch = false, perLap = false } = {}) {
  const track = trackFor(id)
  const tag = editable ? 'button' : 'div'
  return `<${tag} class="circuit-bar" ${venue(track)} ${editable ? 'data-act="circuits" aria-label="Choose circuit, ' + track.name + '"' : ''}>
    <span class="route">${outline(track)}</span>
    <span><small>${editable ? (rematch ? 'Change circuit' : 'Select circuit') : rematch ? 'Next circuit' : 'Circuit'}</small><strong>${track.name}</strong></span>
    <span class="circuit-info">${perLap ? (track.length / 1000).toFixed(2) + ' km<br>per lap' : lapsFor(track) + ' laps<br>3–6 min'}</span>
    ${editable ? icon('next') : ''}
  </${tag}>`
}

function bestTimes(record, laps, perLap) {
  const times = []
  if (perLap && record?.sprintBest > 0) times.push('1 lap ' + raceTime(record.sprintBest, 2))
  if (record?.best > 0) times.push((perLap ? laps + ' laps ' : '') + raceTime(record.best, 2))
  return times.length ? '<span class="best">Best &nbsp; ' + times.join(' · ') + '</span>' : ''
}

export function circuitPicker(current, records = {}, { perLap = false } = {}) {
  return `<h2>Choose circuit</h2><div class="circuits">${Object.values(TRACKS)
    .map((t, i) => {
      const laps = lapsFor(t)
      const distance = perLap
        ? (t.length / 1000).toFixed(2) + ' km per lap'
        : laps + ' laps · ' + ((laps * t.length) / 1000).toFixed(2) + ' km'
      const selected = t.id === current
      return `<button data-track="${t.id}" ${venue(t)} aria-pressed="${selected}">
        <span class="destination"><span>0${i + 1} &nbsp; / &nbsp; ${t.scene}</span>${selected ? '<b>Selected</b>' : ''}</span>
        <span class="circuit-title"><small>${t.style}</small>
          <strong>${t.name}</strong></span>
        <span class="circuit-stats">${distance} · ${t.ramps.length} ramps</span>
        ${outline(t)}
        <span class="circuit-description">${t.description}</span>
        <span class="shortcuts">
          <span><small>Shortcuts</small>${bestTimes(records[t.id], laps, perLap)}</span>
          ${circuits[t.id].cuts.map(c => c.name).join(' &nbsp; / &nbsp; ')}
        </span>
      </button>`
    })
    .join('')}</div>`
}
