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
  handling,
  performanceSheet
} from './builds.js'
import './garage.css'

export const tabs = { body: 'Build', paint: 'Paint', art: 'Graphics', slots: 'Saved' }
export const lenses = { hero: 'Rear', nose: 'Front', side: 'Side', roof: 'Top', wheel: 'Wheel', aero: 'Tail' }
export const initialGarage = () => ({
  tab: 'body',
  channel: 'color',
  view: 'hero',
  full: false,
  art: 'livery',
  part: null,
  confirm: -1
})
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
function row(driver, key) {
  const v = driver[key]
  const name = labelFor(driver, key)
  return `<div class="bay-row option">
  ${arrow(key, -1, name)}
  ${button('parts-' + key, `${picture(driver, key, v)}<span><small>${name}</small>${options[key][v]}</span>`, 'val', `aria-label="Choose ${name}, ${options[key][v]}"`)}
  ${arrow(key, 1, name)}
  </div>`
}

function stats(driver) {
  const { sprint, top, boosted } = handling(driver.model)
  return `<div class="bay-stats">
  <span title="Time to 100 km/h at base acceleration"><small>0–100 km/h</small>${sprint} <i>s</i></span>
  <span title="Full throttle without boost"><small>Top speed</small>${top} <i>km/h</i></span>
  <span title="Top speed with boost"><small>On boost</small>${boosted} <i>km/h</i></span>
  </div>`
}
function build(driver) {
  return `${stats(driver)}<div class="bay-platform">${['model', 'chassis', 'aero', 'wheelStyle'].map(k => row(driver, k)).join('')}</div>
  ${equipped(driver)}`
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
function choices(items, key, prefix, cls) {
  return `<div class="${cls}">${Object.entries(items)
    .map(([k, label]) => button(prefix + '-' + k, label, '', pressed(key === k)))
    .join('')}</div>`
}
const traits = {
  pack: 'Launch hard. Get back up to speed fast after a hit.',
  pursuit: 'Build a lead on straights. Cut deep into tight bends.',
  flow: 'Change lanes fast. Refill the tank on long slides.',
  estate: 'Brake late. Hold a tight line on loose ground.',
  volt: 'Save a full tank for one long pass.'
}

function performance(model) {
  return `<div class="bay-sheet bay-quick">
    <p>${traits[model]}</p>
    ${performanceSheet(model)
      .slice(0, 6)
      .map(
        ({ label, unit, value, level }) =>
          `<div><span>${label}</span><i aria-hidden="true" style="--bar:${level}%"></i><b>${value} <em>${unit}</em></b></div>`
      )
      .join('')}
    </div>`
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
  return `<div class="bay-heading">${button('models', icon('back') + 'Models', 'bay-less')}<i><strong>Ref</strong> / Your car</i></div>
    <div class="bay-compare-switch">${select(pin, true)}${select(model, false)}</div>
    <div class="bay-sheet" aria-live="polite" aria-label="${models[pin]} against ${models[model]}">
    ${performanceSheet(model, pin)
      .map(
        ({ label, unit, value, base, level, mark }) =>
          `<div class="bay-duel"><b>${base}</b><i aria-hidden="true" style="--bar:${mark}%"></i><span>${label} <em>${unit}</em></span><i aria-hidden="true" style="--bar:${level}%"></i><b>${value}</b></div>`
      )
      .join('')}
    </div>`
}
function parts(driver, key) {
  return `<div class="bay-heading">${button('parts-close', icon('back') + labelFor(driver, key), 'bay-less')}<i>${number(Object.keys(options[key]).length)} options</i></div>
    ${grid(driver, key)}
    ${key === 'model' ? performance(driver.model) : `<div class="bay-caption"><b>${options[key][driver[key]]}</b>Cosmetic</div>`}`
}
function paint(driver, state) {
  const paints = driver.chassis === 'hover' ? { ...channels, rims: 'Fans' } : channels
  const channel = state.channel,
    val = driver[channel],
    base = val === 'factory'
  const label = paintChips.find(([, hex]) => hex === val)?.[0] ?? (base ? 'Factory' : 'Custom')
  return `${choices(paints, channel, 'channel', 'bay-switch')}
  <div class="bay-pigment">
    <b>${label}</b>
    ${channel === 'color' ? '' : button('default-' + channel, 'Factory', 'bay-stock', pressed(base, 'Restore original ' + paints[channel] + ' colour'))}
    <label class="bay-hue">${icon('pencil')}${base ? 'Mix colour' : val.toUpperCase()}<input type="color" aria-label="Custom ${paints[channel]} paint" data-tint="${channel}" value="${base ? '#ffffff' : val}" id="color"></label>
  </div>
  <div class="bay-palette">${paintChips.map(([name, hex]) => button('dye-' + hex, '', '', pressed(hex === val, name) + ` title="${name}" style="--sample:${hex}"`)).join('')}</div>
  <div class="bay-heading bay-coat"><b>Body finish</b><i>${options.finishStyle[driver.finishStyle]}</i></div>
  ${grid(driver, 'finishStyle')}`
}
function graphics(driver, art) {
  return `${choices({ livery: 'Livery', decal: 'Door sticker' }, art, 'art', 'bay-switch')}
  <div class="bay-graphic">${['livery', 'decal'].map(k => `<div class="bay-cycle" data-active="${k === art}">${arrow(k, -1)}${button('show-' + k, options[k][driver[k]], 'val', `aria-label="${titles[k]}, ${options[k][driver[k]]}"`)}${arrow(k, 1)}</div>`).join('')}</div>
  ${grid(driver, art)}`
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
  const lensNames = hover ? { ...lenses, wheel: 'Jet' } : lenses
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
  const sections = {
    body: () =>
      state.compare
        ? comparison(driver.model, state.pin)
        : state.part
          ? parts(driver, state.part)
          : build(driver),
    paint: () => paint(driver, state),
    art: () => graphics(driver, state.art),
    slots: () => builds(driver, state, slots)
  }
  const panel = `<section class="garage${state.compare ? ' comparing' : ''}" data-tab="${state.tab}" aria-label="Garage">
    <header class="bay-mast">
    <div class="bay-index">${icon('garage')}Garage<i></i>${number(Object.keys(models).indexOf(driver.model) + 1)} / ${number(Object.keys(models).length)}</div>
    <h2>${models[driver.model]}</h2>
    <p>${CARS[driver.model].advantage}</p>
    </header>
    ${choices(tabs, state.tab, 'tab', 'bay-tabs')}
    <div class="bay-scroll">${sections[state.tab]()}</div>
    <footer>${button('undo', icon('back'), 'bay-undo', 'aria-label="Undo last change"' + (state.undo ? '' : ' disabled'))}
    <button class="hot" data-act="home">${inRoom ? 'Back to room' : 'Done'} ${icon('go')}</button></footer>
  </section>
  <div class="bay-hint">${icon('rotate')}<span>Drag to orbit</span><i></i><span>Scroll or pinch to zoom</span></div>`
  return panel + cameras
}
