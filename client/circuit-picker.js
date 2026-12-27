import { TRACKS, trackFor } from '../shared/track.js'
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

function index(track) {
  return '0' + (Object.keys(TRACKS).indexOf(track.id) + 1)
}

export function circuitBar(id, editable = true) {
  const track = trackFor(id)
  const tag = editable ? 'button' : 'div'
  return `<${tag} class="circuit-bar" style="--ice:${track.palette[0]}" ${editable ? 'data-act="circuits" aria-label="Choose circuit, ' + track.name + '"' : ''}>
    ${outline(track)}
    <span><small>${editable ? 'Select circuit' : 'Circuit'} &nbsp; ${index(track)} / 03</small><strong>${track.name}</strong></span>
    <span class="circuit-info">2 laps<br>${(track.length / 1000).toFixed(2)} km</span>
    ${editable ? icon('next') : ''}
 </${tag}>`
}

export function circuitPicker(current, records = {}) {
  const getBest = track => {
    const best = records[track.id]?.best
    return best > 0
      ? 'Best  ' + Math.floor(best / 60) + ':' + (best % 60).toFixed(2).padStart(5, '0')
      : track.style
  }
  return `<h2>Choose circuit</h2><div class="circuits">${Object.values(TRACKS)
    .map(
      t =>
        `<button data-track="${t.id}" style="--ice:${t.palette[0]};--pic:url('/${t.id === 'lido' ? 'amalfi' : t.id}.webp')" aria-pressed="${t.id === current}">
      <span class="circuit-title"><small>${index(t)} &nbsp; / &nbsp; ${t.scene}</small>
        <strong>${t.name}</strong></span>
      ${outline(t)}
      <span class="circuit-stats"><b>${getBest(t)}</b>${(t.length / 1000).toFixed(2)} km &nbsp; • &nbsp; ${t.ramps.length} ramps</span>
      <span class="circuit-description">${t.description}</span>
   </button>`
    )
    .join('')}</div>`
}
