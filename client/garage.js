import { buildParts, raceBuilds } from './race-builds.js'
import { palettes } from './livery-palettes.js'
import { options, readBuild, readSlots, sameBuild, readPortrait, portraitVersion, models } from './builds.js'
import { initialGarage, lenses, tools } from './garage-menu.js'

// Only the editable build is stored or restored. Keep race identity, name,
// selected circuit and any in-progress solo championship outside these slots.
export function garageControls({ driver, world, canvas, read, write, save, toast, draw, active }) {
  const key = 'turbolido.cars'
  const slots = readSlots(read(key))
  const undo = []
  const previewKey = i => key + '.paint.' + i
  const photos = slots.map((build, i) => readPortrait(read(previewKey(i)), build))
  const capturing = []
  async function rememberPhoto(i, stored) {
    const model = slots[i]
    if (capturing[i] === model) return
    capturing[i] = model
    photos[i] = null
    try {
      const picture = await world.portrait()
      if (model !== slots[i]) return
      const raw = JSON.stringify({ model, image: picture, version: portraitVersion })
      const image = readPortrait(raw, model)
      if (!image) return
      photos[i] = image
      if (stored && sameBuild(readSlots(read(key))[i], model)) write(previewKey(i), raw)
      if (active() && state.tool === 'slots') {
        const thumb = document.querySelector('[data-bay="load-' + i + '"] img')
        if (thumb) thumb.src = image
      }
    } catch {
      // Saving the car remains independent of its optional preview.
    } finally {
      if (capturing[i] === model) capturing[i] = null
    }
  }
  function syncSlots(index) {
    const latest = readSlots(read(key))
    let changed = false
    for (const [i, build] of latest.entries()) {
      if ((!build && !slots[i]) || sameBuild(slots[i], build)) continue
      if (i === index) changed = true
      slots[i] = build
      photos[i] = readPortrait(read(previewKey(i)), build)
    }
    return changed
  }
  let exporting = false
  async function download() {
    if (exporting || !state.full) return
    exporting = true
    try {
      const blob = await world.photograph()
      if (!active() || !state.full) return
      if (!blob) throw new Error('Capture unavailable')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.download = 'Turbolido - ' + models[driver.model] + '.png'
      a.href = url
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      a.click()
    } catch {
      if (active()) toast('Photo unavailable')
    } finally {
      exporting = false
    }
  }
  let state = initialGarage()
  function refresh(resetScroll = false) {
    state.undo = !!undo.length
    state.photos = photos
    const focus = document.activeElement
    const menu = document.getElementById('menu')
    const pick = '.bay-grid .bay-part[aria-pressed="true"]'
    const previous = menu.querySelector(pick)?.dataset.bay
    const scroll = resetScroll ? 0 : menu.querySelector('.bay-scroll')?.scrollTop || 0
    document.body.dataset.inspection = state.full ? 'full' : 'edit'
    draw(driver, state, slots)
    const list = menu.querySelector('.bay-scroll')
    const selected = list?.querySelector(pick)
    if (list) list.scrollTop = scroll
    if (focus?.matches?.('button,input') && !focus.isConnected) {
      // Z can move the selection to the other end of a long list.
      // Follow it when the old tile had focus. Keep keyboard focus on
      // Match, the step arrows and other controls when using those.
      const id = selected && previous && focus.dataset.bay === previous ? selected.dataset.bay : focus.dataset.bay
      const next = [...menu.querySelectorAll('button,input')].find(el =>
        id
          ? el.dataset.bay === id
          : focus.id
            ? el.id === focus.id
            : el.dataset.act === focus.dataset.act
      )
      const target =
        next && !next.disabled
          ? next
          : (menu.querySelector('.bay-compare-choice [data-act="model+"]') ??
            menu.querySelector('.bay-part[aria-pressed="true"]') ??
            menu.querySelector('.bay-tools [aria-pressed="true"],.bay-wide'))
      target?.focus({ preventScroll: true })
      if (target?.closest('.bay-scroll') && !target.closest('.bay-picker'))
        target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    }
    if (selected && list.querySelector('.bay-picker') && (resetScroll || previous !== selected.dataset.bay))
      selected.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }
  function inspect(view, angle = 0, lift = 0) {
    if (!Object.hasOwn(lenses, view)) return
    state.view = view
    world.inspect(view, angle, lift)
  }
  function change(data, remember = true) {
    const prev = readBuild(driver),
      next = readBuild({ ...driver, ...data })
    if (sameBuild(prev, next)) return false
    if (prev.model !== next.model && !state.compare) state.pin = prev.model
    if (remember) {
      if (undo.length === 36) undo.shift()
      undo.push(prev)
    }
    Object.assign(driver, next)
    save(...Object.keys(next).filter(key => next[key] !== prev[key]))
    if (!sameBuild({ ...prev, power: next.power }, next)) world.customize(driver)
    return true
  }
  function edit(k, v) {
    change({ [k]: v })
    state.confirm = -1
    refresh()
  }
  function action(id) {
    const [command, v, opt] = id.split('-')
    let resetScroll = false
    const confirm = state.confirm
    state.confirm = -1
    switch (command) {
      case 'tool':
        if (!Object.hasOwn(tools, v)) return
        state.tool = v
        state.presets = false
        state.compare = false
        resetScroll = true
        inspect(...tools[v].slice(1))
        break
      case 'compare': {
        const list = Object.keys(models)
        if (!state.pin || state.pin === driver.model) state.pin = list.find(id => id !== driver.model)
        state.compare = true
        resetScroll = true
        break
      }
      case 'fit':
        if (state.tool !== 'model' || !state.presets || !Object.hasOwn(raceBuilds, v)) return
        change(buildParts(raceBuilds[v]))
        break
      case 'presets':
      case 'models':
        state.presets = command === 'presets'
        state.compare = false
        resetScroll = true
        break
      case 'against': {
        const list = Object.keys(models)
        state.pin = list[(list.indexOf(state.pin) + (v === 'next' ? 1 : -1) + list.length) % list.length]
        break
      }
      case 'match':
        if (state.tool !== 'livery') return
        change(palettes[driver.livery])
        break
      case 'step': {
        const key = state.tool
        if (!Object.hasOwn(options, key)) return
        const ids = Object.keys(options[key])
        const offset = v === 'next' ? 1 : -1
        return edit(key, ids[(ids.indexOf(driver[key]) + offset + ids.length) % ids.length])
      }
      case 'pick':
        if (Object.hasOwn(options, v) && Object.hasOwn(options[v], opt)) return edit(v, opt)
        return
      case 'dye':
        return edit(state.tool, v)
      case 'default':
        return edit(state.tool, 'factory')
      case 'undo':
        if (undo.length) change(undo.pop(), false)
        break
      case 'save': {
        const i = Number(v)
        if (!Object.hasOwn(slots, i)) return
        if (syncSlots(i)) {
          toast('Slot ' + (i + 1) + ' changed in another tab. Review the new car.')
          break
        }
        if (slots[i] && confirm !== i) {
          state.confirm = i
          break
        }
        slots[i] = readBuild(driver)
        const stored = write(key, JSON.stringify(slots)) !== false
        rememberPhoto(i, stored)
        toast(stored ? 'Saved in slot ' + (i + 1) : 'Saved for this session only')
        break
      }
      case 'load': {
        const i = Number(v)
        if (syncSlots(i)) {
          toast('This car changed in another tab. Review it before loading.')
          break
        }
        if (slots[i]) {
          change(slots[i])
          inspect('hero')
          // Regenerate a missing or obsolete thumbnail only for the car
          // being loaded. Opening Saved must not build all four cars.
          if (!photos[i]) rememberPhoto(i, true)
        }
        break
      }
      case 'cancel':
        break
      case 'lens':
        inspect(v)
        break
      case 'out':
        world.zoom(1 / 1.19)
        return
      case 'in':
        world.zoom(1.19)
        return
      case 'export':
        return download()
      case 'photo':
        state.full = !state.full
        world.fullView(state.full)
        break
      default:
        return
    }
    refresh(resetScroll)
  }
  function back() {
    if (state.full) action('photo')
    else if (state.confirm >= 0) action('cancel')
    else if (state.compare || state.presets) action('models')
    else return false
    return true
  }
  const contacts = new Map()
  canvas.addEventListener('pointerdown', e => {
    if (!active() || e.button !== 0 || contacts.size >= 2) return
    canvas.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId, e)
  })
  canvas.addEventListener('pointermove', e => {
    const prev = contacts.get(e.pointerId)
    if (!prev || !active()) return
    if (contacts.size === 2) {
      const other = [...contacts.values()].find(f => f.pointerId !== e.pointerId)
      const dist = pt => Math.max(20, Math.hypot(pt.clientX - other.clientX, pt.clientY - other.clientY))
      world.zoom(dist(e) / dist(prev))
    } else {
      world.rotate((e.clientX - prev.clientX) * 0.009, (e.clientY - prev.clientY) * 0.012)
    }
    contacts.set(e.pointerId, e)
  })
  for (const type of ['lostpointercapture', 'pointercancel', 'pointerup'])
    canvas.addEventListener(type, e => contacts.delete(e.pointerId))
  canvas.addEventListener(
    'wheel',
    e => {
      if (!active()) return
      e.preventDefault()
      const unit = e.deltaMode === 0 ? 1 : e.deltaMode === 1 ? 16 : innerHeight
      world.zoom(Math.exp(Math.max(-0.42, Math.min(0.42, -e.deltaY * unit * 0.0012))))
    },
    { passive: false }
  )
  function keys(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false
    if (e.code === 'KeyI' && !e.repeat) action('photo')
    else if (e.code === 'KeyP' && !e.repeat && state.full) download()
    else if (e.code === 'KeyZ' && !e.repeat && !state.full) action('undo')
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') action('in')
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') action('out')
    else if (e.code === 'KeyA' || e.code === 'KeyD') world.rotate(e.code === 'KeyA' ? -0.129 : 0.129)
    else if (e.code === 'KeyW' || e.code === 'KeyS') world.rotate(0, e.code === 'KeyW' ? 0.16 : -0.16)
    else if (e.code === 'Digit0') action('lens-hero')
    else return false
    return true
  }
  return {
    action,
    edit,
    back,
    keys,
    get slots() {
      return slots
    },
    syncSlots,
    replaceSlots(next) {
      undo.length = 0
      next.forEach((build, i) => {
        slots[i] = build
        photos[i] = readPortrait(read(previewKey(i)), build)
      })
    },
    open() {
      syncSlots()
      contacts.clear()
      undo.length = 0
      state = initialGarage()
      world.rotate()
      refresh(true)
    }
  }
}
