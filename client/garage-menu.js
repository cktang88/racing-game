import { buildParts, raceBuilds } from './race-builds.js'
import { palettes } from './livery-palettes.js'
import { asset } from './assets.js'
import { CARS } from '../shared/models.js'
import { powerFor, POWERS } from '../shared/powers.js'
import { equipped } from './abilities.js'
import { icon } from './icons.js'
import {
  models,
  options,
  titles,
  channels,
  paintChips,
  readBuild,
  readSlots,
  sameBuild,
  stockStats,
  performanceSheet
} from './builds.js'
import './garage.css'

// Every tool is a direct destination. Its key is the build field it edits.
export const tools = {
  model: ['Model', 'hero'],
  chassis: ['Chassis', 'side'],
  aero: ['Aero', 'aero'],
  wheelStyle: ['Wheels', 'wheel'],
  rims: ['Rim paint', 'wheel'],
  color: ['Body paint', 'hero'],
  // Start just forward of the door to see its number and the bonnet.
  // A tap on Side still returns to an exact profile.
  livery: ['Livery', 'side', -0.42, 0.92],
  accent: ['Vinyl tint', 'side'],
  decal: ['Sticker', 'side'],
  slots: ['Saved', 'hero']
}
export const lenses = { hero: 'Rear', nose: 'Front', side: 'Side', roof: 'Top', wheel: 'Wheel', aero: 'Tail' }
export const initialGarage = () => ({ tool: 'model', view: 'hero', full: false, confirm: -1 })
const number = n => String(n).padStart(2, '0')
const thumb = (key, id) =>
  `<img draggable="false" src="${asset('/parts/' + key + '-' + id + '.webp')}" alt="">`
const button = (id, content, cls = '', props = '') =>
  `<button data-bay="${id}" class="${cls}" ${props}>${content}</button>`
const pressed = (v, label = '') => `aria-pressed="${!!v}" ${label ? `aria-label="${label}"` : ''}`
const fan = (driver, key) => driver.chassis === 'hover' && key === 'wheelStyle'
const labelFor = (driver, key) => (fan(driver, key) ? 'Fans' : titles[key])
const picture = (driver, key, id) => thumb(fan(driver, key) ? 'turbine' : key, id)
function arrow(key, step, label = titles[key]) {
  const positive = step > 0
  return `<button class="bay-arrow" data-act="${key}${positive ? '+' : '-'}" aria-label="${positive ? 'Next' : 'Previous'} ${label}">${icon(positive ? 'next' : 'prev')}</button>`
}
// Draw the silhouettes at the size of the tool strip. Thumbnails in
// the catalogue show the actual parts, including hover turbines.
const outlines = {
  model:
    'M2 16v-4l3-1 4-5h11l6 5 4 1v4h-3m-6 0H11m-6 0H2 M8 11h14l-4-5m-4 0v5 M5 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0m16 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  chassis: 'M5 3h7v5H5zM20 3h7v5h-7zM5 16h7v5H5zM20 16h7v5h-7zM9 8v8m14-8v8M9 12h14m-7-4v8',
  aero: 'M3 5l25-1 1 3-22 3zM12 10l-2 6m10-7-2 7m-13 3 3-3h16l3 3',
  wheelStyle:
    'M6 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0m8 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 2v8m2 1 7-2m-7 5 4 6m-7-6-5 6m4-9L7 9',
  livery: 'M3 20 14 4h4L7 20zm9 0L23 4h6L18 20z',
  decal: 'M4 19 7 4h20v9l-8 7H4zm15 1 1-7h7M12 9h8m-9 4h4',
  slots: 'M5 21V8l11-6 11 6v13M9 21V10h14v11M10 14h12m-12 4h12'
}
function toolStrip(driver, active) {
  return (
    '<nav class="bay-tools" aria-label="Car designer">' +
    Object.entries(tools)
      .map(([key, [title]]) => {
        const hover = driver.chassis === 'hover'
        const label = hover && key === 'rims' ? 'Fan paint' : fan(driver, key) ? 'Fans' : title
        const glyph = outlines[key]
          ? '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="' + outlines[key] + '"/></svg>'
          : '<i class="sample" style="--sample:' +
            (driver[key] === 'factory' ? 'linear-gradient(115deg,#e2f3f9 48%,#445672 49%)' : driver[key]) +
            '"></i>'
        const current =
          options[key]?.[driver[key]] ?? (Object.hasOwn(channels, key) ? paintName(driver[key]) : '')
        return button(
          'tool-' + key,
          glyph + '<span>' + label + '</span>',
          '',
          pressed(active === key, current ? label + ', ' + current : label)
        )
      })
      .join('') +
    '</nav>'
  )
}
function grid(driver, key) {
  const n = Object.keys(options[key]).length
  const buttons = Object.entries(options[key]).map(([id, name]) => {
    const image =
      key === 'decal' && (id === 'none' || id === 'auto')
        ? `<div class="bay-mark">${id === 'none' ? icon('close') : icon('race')}</div>`
        : picture(driver, key, id)
    return button(
      'pick-' + key + '-' + id,
      image + '<span>' + name + '</span>',
      'bay-part',
      pressed(driver[key] === id, labelFor(driver, key) + ' ' + name)
    )
  })
  if (key === 'model')
    buttons.push(
      button(
        'compare',
        `<svg viewBox="0 0 32 22" aria-hidden="true"><path d="M2 6H23 M2 11H29 M2 16H16" stroke="currentColor" stroke-width="3"/><path d="M19 2V20" stroke="#fff" stroke-width="1.4"/></svg><span>Compare</span>`,
        'bay-part bay-pin',
        `aria-label="Compare ${models[driver.model]} with another car"`
      )
    )
  return `<div class="bay-grid grid-${key}" style="--columns:${n <= 4 ? n : 3}">${buttons.join('')}</div>`
}
function performance(model) {
  return `<div class="bay-rating" aria-label="Stock performance before powers">
    ${stockStats(model)
      .map(
        ({ label, value, unit, level, rank, hint }) =>
          `<div title="${hint} · Rank ${rank} of ${Object.keys(models).length}" data-rank="${rank}">
    <span>${label}</span><i aria-hidden="true" style="--bar:${level}%"></i>
    <b>${value} <em>${unit}</em></b></div>`
      )
      .join('')}</div>`
}
function comparison(model, pin) {
  const select = (id, other) => {
    const step = dir =>
      other
        ? button(
            'against-' + dir,
            icon(dir),
            'bay-arrow',
            `aria-label="${dir === 'next' ? 'Next' : 'Previous'} reference car"`
          )
        : arrow('model', dir === 'next' ? 1 : -1)
    return `<div class="bay-compare-choice">${step('prev')}<span>${thumb('model', id)}${models[id]}</span>${step('next')}</div>`
  }
  return `<div class="bay-heading">${button('models', icon('back') + 'Models', 'bay-less')}<i><strong>Reference</strong> / Your car</i></div>
    <div class="bay-compare-switch">${select(pin, true)}${select(model, false)}</div>
    <div class="bay-sheet" aria-live="polite" aria-label="Stock ${models[pin]} against ${models[model]}">
    ${performanceSheet(model, pin)
      .map(
        ({ label, unit, value, base, level, mark }) =>
          `<div class="bay-duel"><b>${base}</b><i aria-hidden="true" style="--bar:${mark}%"></i><span>${label} <em>${unit}</em></span><i aria-hidden="true" style="--bar:${level}%"></i><b>${value}</b></div>`
      )
      .join('')}
    </div>`
}
const paintName = val =>
  paintChips.find(([, hex]) => hex === val)?.[0] ?? (val === 'factory' ? 'Factory' : 'Custom')
function paint(driver, channel) {
  const val = driver[channel],
    base = val === 'factory'
  const target = channel === 'rims' && driver.chassis === 'hover' ? 'Fan paint' : tools[channel][0]
  return `<div class="bay-heading"><b>${target}</b><i>${paintName(val)}</i></div>
  <div class="bay-palette">${paintChips.map(([name, hex]) => button('dye-' + hex, '', '', pressed(hex === val, name) + ` title="${name}" style="--sample:${hex}"`)).join('')}</div>
  <div class="bay-pigment">
    <label class="bay-hue">${icon('pencil')} Custom ${base ? '' : val.toUpperCase()}<input type="color" aria-label="Custom ${target}" data-tint="${channel}" value="${base ? '#ffffff' : val}" id="color"></label>
    ${channel === 'color' ? '' : button('default', 'Factory', 'bay-stock', pressed(base, 'Restore original ' + target))}
  </div>
  ${channel === 'color' ? `<div class="bay-heading"><b>Body finish</b><i>${options.finishStyle[driver.finishStyle]}</i></div>${grid(driver, 'finishStyle')}` : ''}`
}
function matchPaint(driver) {
  const colors = palettes[driver.livery]
  const matched = Object.entries(colors).every(([k, v]) => v === driver[k])
  const chips = Object.values(colors)
    .map(c => `<span style="background:${c}"></span>`)
    .join('')
  const label =
    'Match body, vinyl and ' + (driver.chassis === 'hover' ? 'fan' : 'rim') + ' paint to this livery'
  return button(
    'match',
    `<span class="bay-swatches">${chips}</span> ${matched ? 'Matched' : 'Match'}`,
    'bay-match',
    `aria-label="${label}" title="${label}" aria-pressed="${matched}"`
  )
}
// Keep the installed part and adjacent choices within reach on short
// displays, including when the selection is far down the catalogue.
function partPicker(driver, key) {
  const ids = Object.keys(options[key])
  const title = labelFor(driver, key)
  const selected = options[key][driver[key]]
  if (ids.length <= 6) return `<div class="bay-heading"><b>${title}</b><i>${selected}</i></div>`
  const at = number(ids.indexOf(driver[key]) + 1)
  return `<div class="bay-heading bay-picker">
    ${button('step-prev', icon('prev'), 'bay-arrow', 'aria-label="Previous ' + title + '"')}
    <b>${selected}</b><i>${at} / ${number(ids.length)}</i>
    ${key === 'livery' ? matchPaint(driver) : ''}
    ${button('step-next', icon('next'), 'bay-arrow', 'aria-label="Next ' + title + '"')}
  </div>`
}
function modelShelf(driver, presets, fitted) {
  const tabs = `<div class="bay-shelf">
    ${button('models', 'Models <i>' + number(Object.keys(models).length) + '</i>', '', pressed(!presets))}
    ${button('presets', 'Race builds <i>' + number(Object.keys(raceBuilds).length) + '</i>', '', pressed(presets))}
  </div>`
  if (!presets)
    return (
      tabs +
      grid(driver, 'model') +
      '<div class="bay-legend">Stock performance<span>Before powers</span></div>' +
      performance(driver.model)
    )
  const builds = Object.entries(raceBuilds).map(([id, build]) => {
    const label = build.name + ', ' + models[build.model]
    return button(
      'fit-' + id,
      thumb('build', id) + '<span>' + build.name + '</span>',
      'bay-part',
      pressed(fitted === id, label) + ' title="' + label + '"'
    )
  })
  return (
    tabs +
    '<div class="bay-grid grid-build" style="--columns:4">' +
    builds.join('') +
    '</div><p class="bay-note">Fits car and parts. Keeps power setting.</p>'
  )
}
function catalogue(driver, state, slots, fitted) {
  const key = state.tool
  if (key === 'slots') return builds(driver, state, slots)
  if (Object.hasOwn(channels, key)) return paint(driver, key)
  if (key === 'model') {
    if (state.compare) return comparison(driver.model, state.pin)
    return modelShelf(driver, state.presets, fitted)
  }
  return `${partPicker(driver, key)}${grid(driver, key)}<p class="bay-note">Cosmetic only</p>`
}
function builds(driver, state, slots) {
  return `<div class="bay-heading"><b>My cars</b><i>On this device</i></div>
  <div class="bay-slots">${slots
    .map((build, i) => {
      const slot = number(i + 1)
      const equal = sameBuild(driver, build)
      if (!build)
        return button(
          'save-' + i,
          `<i>${slot}</i><span>Save current car</span>${icon('go')}`,
          'bay-empty',
          `aria-label="Save current car in slot ${i + 1}"`
        )
      const car = state.photos?.[i]
        ? `<img draggable="false" src="${state.photos[i]}" alt="">`
        : thumb('model', build.model)
      const content = `<i>${slot}</i>${car}<span><small>${options.chassis[build.chassis]} · ${POWERS[powerFor(build)].name}</small>${models[build.model]}</span>`
      const confirm = state.confirm === i
      return `<div class="bay-stored" style="--chip:${build.color}">
    ${button('load-' + i, content, 'bay-load', `aria-label="Load car ${i + 1}, ${models[build.model]}"`)}
    ${confirm ? button('cancel', 'Cancel', 'bay-cancel') : ''}
    ${button('save-' + i, equal ? 'Saved' : confirm ? 'Replace?' : 'Save here', 'bay-save' + (confirm ? ' bay-ask' : ''), equal ? 'disabled' : `aria-label="${confirm ? 'Confirm replacing' : 'Save over'} slot ${i + 1}"`)}
    </div>`
    })
    .join('')}</div>`
}

function cameraBar(state, hover) {
  const lensNames = hover ? { ...lenses, wheel: 'Fan' } : lenses
  return `${state.full ? button('export', icon('export') + 'Save photo', 'bay-shutter', 'aria-label="Download car photo" title="Save photo (P)"') : ''}<aside class="bay-view">
    <div class="bay-cameras">
       ${Object.entries(lensNames)
         .map(([id, title]) => button('lens-' + id, title, '', pressed(id === state.view, title + ' camera')))
         .join('')}
    </div>
    <div class="bay-photo">
      ${button('out', '−', '', 'aria-label="Zoom out"') + button('in', '+', '', 'aria-label="Zoom in"')}
      ${button('photo', icon(state.full ? 'back' : 'inspect') + '<span>' + (state.full ? 'Edit' : 'Inspect') + '</span>', 'bay-wide', pressed(state.full, state.full ? 'Back to editor' : 'Inspect full screen'))}
    </div>
  </aside>`
}

export function garagePanel(data, state = initialGarage(), slots = readSlots(null), inRoom = false) {
  const driver = readBuild(data)
  const cameras = cameraBar(state, driver.chassis === 'hover')
  if (state.full) return cameras
  const fitted = Object.keys(raceBuilds).find(id => sameBuild(buildParts(raceBuilds[id]), driver))
  const preview = fitted
    ? thumb('build', fitted)
    : driver.chassis === 'formula' ? thumb('chassis', 'formula') : thumb('model', driver.model)
  const title = state.presets && fitted ? raceBuilds[fitted].name : CARS[driver.model].advantage
  const panel = `<section class="garage${state.compare ? ' comparing' : ''}" data-tool="${state.tool}" aria-label="Garage">
    <header class="bay-mast">
    <div class="bay-index">${icon('garage')}Garage<i></i>${number(Object.keys(models).indexOf(driver.model) + 1)} / ${number(Object.keys(models).length)}</div>
    <h2>${models[driver.model]}</h2>
    <p>${title}</p>
    </header>
    ${toolStrip(driver, state.tool)}
    <div class="bay-scroll">${catalogue(driver, state, slots, fitted)}</div>
    <footer>${equipped(driver)}
    ${button('undo', icon('back') + '<span>Undo</span>', 'bay-undo', 'aria-label="Undo last change"' + (state.undo ? '' : ' disabled'))}
    <button class="hot" data-act="home">${inRoom ? 'Back to room' : 'Done'} ${icon('go')}</button></footer>
  </section>
  <div class="bay-opening" aria-hidden="true">${preview}</div>
  <div class="bay-hint">${icon('rotate')}<span>Drag to orbit</span><i></i><span>Scroll or pinch to zoom</span></div>`
  return panel + cameras
}
