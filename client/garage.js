import {
  channels,
  options,
  readBuild,
  readSlots,
  sameBuild,
  readPortrait,
  portraitVersion,
  models
} from './builds.js'
import { initialGarage, lenses, tabs } from './garage-menu.js'

// Only the editable build is stored or restored. Keep race identity, name,
// selected circuit and any in-progress solo championship outside these slots.
export function garageControls({ driver, world, canvas, read, write, save, toast, draw, active }) {
  const key = 'turbolido.cars'
  const slots = readSlots(read(key))
  const undo = []
  const previewKey = i => key + '.paint.' + i
  const photos = slots.map((build, i) => readPortrait(read(previewKey(i)), build))
  async function rememberPhoto(i, stored) {
    photos[i] = null
    const model = slots[i]
    try {
      const picture = await world.portrait()
      if (model !== slots[i]) return
      const raw = JSON.stringify({ model, image: picture, version: portraitVersion })
      const image = readPortrait(raw, model)
      if (!image) return
      photos[i] = image
      if (stored && sameBuild(readSlots(read(key))[i], model)) write(previewKey(i), raw)
      if (active() && state.tab === 'slots') {
        const thumb = document.querySelector('[data-bay="load-' + i + '"] img')
        if (thumb) thumb.src = image
      }
    } catch {
      // Saving the car remains independent of its optional preview.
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
    const scroll = resetScroll ? 0 : menu.querySelector('.bay-scroll')?.scrollTop || 0
    document.body.dataset.inspection = state.full ? 'full' : 'edit'
    draw(driver, state, slots)
    const list = menu.querySelector('.bay-scroll')
    if (list) list.scrollTop = scroll
    if (focus?.matches?.('button,input') && !focus.isConnected) {
      const next = [...menu.querySelectorAll('button,input')].find(el =>
        focus.dataset.bay
          ? el.dataset.bay === focus.dataset.bay
          : focus.id
            ? el.id === focus.id
            : el.dataset.act === focus.dataset.act
      )
      const target =
        next && !next.disabled
          ? next
          : (menu.querySelector('.bay-compare-choice [data-act="model+"]') ??
            menu.querySelector('.bay-part[aria-pressed="true"]') ??
            menu.querySelector('.bay-tabs [aria-pressed="true"],.bay-wide'))
      target?.focus({ preventScroll: true })
      if (target?.closest('.bay-scroll'))
        target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    }
  }
  function inspect(view) {
    if (!Object.hasOwn(lenses, view)) return
    state.view = view
    world.inspect(view)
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
    if (k === 'wheelStyle' && state.view !== 'wheel') inspect('wheel')
    if (k === 'decal' || k === 'livery') {
      if (state.art !== k) inspect(k === 'decal' ? 'side' : 'hero')
      state.art = k
    }
    if (k === 'chassis' && state.view === 'wheel') inspect('hero')
    state.confirm = -1
    refresh()
  }
  function action(id) {
    const [command, v, opt] = id.split('-')
    let resetScroll = false
    const confirm = state.confirm
    state.confirm = -1
    switch (command) {
      case 'tab':
        state.compare = false
        if (!Object.hasOwn(tabs, v)) return
        state.tab = v
        state.part = null
        resetScroll = true
        if (v === 'art') inspect(state.art === 'decal' ? 'side' : 'hero')
        else if (v === 'paint') inspect(state.channel === 'rims' ? 'wheel' : 'hero')
        else if (state.view === 'wheel' || state.view === 'aero') inspect('hero')
        break
      case 'compare': {
        const list = Object.keys(models)
        if (!state.pin || state.pin === driver.model) state.pin = list.find(id => id !== driver.model)
        state.compare = true
        resetScroll = true
        break
      }
      case 'models':
        state.compare = false
        resetScroll = true
        break
      case 'against': {
        const list = Object.keys(models)
        state.pin = list[(list.indexOf(state.pin) + (v === 'next' ? 1 : -1) + list.length) % list.length]
        break
      }
      case 'parts':
        state.pin = driver.model
        state.part = Object.hasOwn(options, v) ? v : null
        inspect(v === 'wheelStyle' ? 'wheel' : v === 'aero' ? 'aero' : v === 'chassis' ? 'side' : 'hero')
        resetScroll = true
        break
      case 'show':
      case 'art':
        if (v !== 'decal' && v !== 'livery') return
        state.art = v
        inspect(v === 'decal' ? 'side' : 'hero')
        resetScroll = true
        break
      case 'channel':
        if (!Object.hasOwn(channels, v)) return
        state.channel = v
        if (v === 'rims') inspect('wheel')
        else if (state.view === 'wheel') inspect('hero')
        break
      case 'pick':
        if (Object.hasOwn(options, v) && Object.hasOwn(options[v], opt)) return edit(v, opt)
        return
      case 'dye':
        return edit(state.channel, v)
      case 'default':
        return edit(state.channel, 'factory')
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
      case 'load':
        if (syncSlots(Number(v))) {
          toast('This car changed in another tab. Review it before loading.')
          break
        }
        if (slots[Number(v)]) {
          change(slots[Number(v)])
          inspect('hero')
        }
        break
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
    else if (state.compare) action('models')
    else if (state.part) action('parts-close')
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
