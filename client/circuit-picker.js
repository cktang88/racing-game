import { asset } from './assets.js'
import { lapsFor } from '../shared/tuning.js'
import { TRACKS, trackFor } from '../shared/track.js'
import { raceTime } from './records.js'
import { icon } from './icons.js'
import './circuit-picker.css'

const paths = new Map()
function outline(track) {
  if (paths.has(track.id)) return paths.get(track.id)
  const { box, sample, length } = track
  const [x, y, right, bottom] = box
  let path = ''
  for (let s = 0; s < length; s += 5) {
    const p = sample(s)
    path += (s ? 'L' : 'M') + Math.round(p.x) + ' ' + Math.round(p.z)
  }
  let cuts = ''
  for (const cut of track.cuts) {
    for (let s = cut.start; s <= cut.end; s += 4) {
      const p = sample(s, 0, cut.route)
      cuts += (s === cut.start ? 'M' : 'L') + Math.round(p.x) + ' ' + Math.round(p.z)
    }
  }
  const start = sample(0)
  const view = [x - 32, y - 32, right - x + 64, bottom - y + 64].join(' ')
  const result = `<svg aria-hidden="true" class="silhouette" viewBox="${view}" fill="none" stroke-linejoin="round">
    <path d="${path}Z" stroke="#fff" stroke-width="17"/>
    <path d="${cuts}" stroke="var(--ice)" stroke-width="10"/>
    <circle cx="${start.x}" cy="${start.z}" r="22" fill="var(--hot)" stroke="white" stroke-width="8"/>
 </svg>`
  paths.set(track.id, result)
  return result
}

function venue(t) {
  return `style="--ice:${t.palette[0]};--pic:url('${asset('/circuits/' + t.id + '.webp')}')"`
}

export function circuitBar(id, editable = true, rematch = false) {
  const track = trackFor(id)
  const tag = editable ? 'button' : 'div'
  return `<${tag} class="circuit-bar" ${venue(track)} ${editable ? 'data-act="circuits" aria-label="Choose circuit, ' + track.name + '"' : ''}>
    <span class="route">${outline(track)}</span>
    <span><small>${editable ? (rematch ? 'Change circuit' : 'Select circuit') : (rematch ? 'Next circuit' : 'Circuit')}</small><strong>${track.name}</strong></span>
    <span class="circuit-info">${lapsFor(track)} laps<br>3–6 min</span>
    ${editable ? icon('next') : ''}
  </${tag}>`
}

export function circuitPicker(current, records = {}) {
  return `<h2>Choose circuit</h2><div class="circuits">${Object.values(TRACKS)
    .map((t, i) => {
      const best = records[t.id]?.best
      const selected = t.id === current
      return `<button data-track="${t.id}" ${venue(t)} aria-pressed="${selected}">
        <span class="destination"><span>0${i + 1} &nbsp; / &nbsp; ${t.scene}</span>${selected ? '<b>Selected</b>' : ''}</span>
        <span class="circuit-title"><small>${t.style}</small>
          <strong>${t.name}</strong></span>
        <span class="circuit-stats">${lapsFor(t)} laps · ${((lapsFor(t) * t.length) / 1000).toFixed(2)} km · ${t.ramps.length} ramps</span>
        ${outline(t)}
        <span class="circuit-description">${t.description}</span>
        <span class="shortcuts">
          <span><small>Shortcuts</small>${best > 0 ? `<span class="best">Best &nbsp; ${raceTime(best, 2)}</span>` : ''}</span>
          ${t.cuts.map(c => c.name).join(' &nbsp; / &nbsp; ')}
        </span>
      </button>`
    })
    .join('')}</div>`
}
