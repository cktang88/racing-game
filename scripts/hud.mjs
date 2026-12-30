// Exercise the actual instruments and controls without needing a GPU.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { RACE_ITEMS } from '../shared/items.js'

const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [430, 932],
  [480, 520],
  [500, 640],
  [568, 320],
  [320, 320],
  [360, 340],
  [431, 370],
  [460, 370],
  [478, 370],
  [480, 320],
  [512, 775],
  [502, 492],
  [526, 375],
  [560, 320],
  [596, 569],
  [650, 500],
  [600, 700],
  [800, 450],
  [800, 500],
  [667, 375],
  [740, 720],
  [844, 390],
  [820, 1180],
  [520, 520],
  [640, 640],
  [512, 410],
  [932, 430],
  [960, 540],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
  [3440, 1440],
  [5120, 1440]
]
const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'race-instruments',
      enforce: 'pre',
      transform(src, file) {
        if (!file.endsWith('/client/main.js')) return
        const start = src.indexOf('import { openRenderer }')
        assert.ok(start > 0)
        return (
          src.slice(0, start) +
          `
        import {createHUD} from './hud.js'
        import {finishCamera} from './finish-camera.js'
        import {crossing} from './finish-shot.js'
        import './finish-shot.css'
        import {createThreat} from './threat.js'
        import './threat.css'
        import {boostCaption} from './preferences.js'
        import {touchButtons} from './touch.js'
        import {tools} from './menu.js'
        import {createRace,ITEMS,POWERS} from '../shared/sim.js'
        window.modules={crossing,finishCamera,createHUD,createThreat,touchButtons,tools,createRace,boostCaption,ITEMS,POWERS}`
        )
      }
    }
  ]
})
await server.listen()

function setup() {
  const { createHUD, createThreat, touchButtons, tools, createRace, boostCaption, ITEMS, POWERS } =
    window.modules
  const $ = id => document.getElementById(id)
  for (const id of ['loading', 'menu', 'wash']) $(id).hidden = true
  for (const id of ['hud', 'touch']) $(id).hidden = false
  const hud = createHUD($('hud'), null, () => (window.gateTaps = (window.gateTaps || 0) + 1))
  const threat = createThreat($('hud'))
  const camera = window.modules.finishCamera($('hud'), $('touch'))
  const settings = { pairDrift: true }
  hud.boostLabel(boostCaption(settings))
  const log = []
  window.steering = 0
  const lift = touchButtons(
    $('touch'),
    boostCaption(settings),
    (...a) => log.push(a),
    value => {
      window.steering = value
    }
  )
  document.body.dataset.view = 'race'
  const player = { name: 'Test', id: 'id', model: 'pack', power: 'pack', color: '#ffad05' }
  tools(player, true, false, true)
  const race = createRace([player], 'nami')
  const [me] = race.cars
  Object.assign(me, {
    v: 56,
    s: 221,
    rank: 8,
    power: 'pack',
    active: true,
    item: 'hop',
    boost: 100,
    drifting: true,
    driftTime: 0.38,
    boosting: true
  })
  race.time = 85.43
  for (const side of [1, -1])
    Object.assign(race.cars[side === 1 ? 1 : 2], { s: me.s - 2, x: me.x + side * 3 })
  Object.assign(
    race.cars.find(c => c.rank === 7),
    { name: 'WMMMMMMMMMMMMM', boosting: true, s: me.s + 18 }
  )
  const update = (mode = 'race', controller = false) => {
    $('pending').hidden = mode !== 'slow'
    $('pending').textContent = 'Connection slow · Controls delayed'
    const grid = mode === 'grid'
    me.power = mode === 'gate' ? 'swap' : 'pack'
    race.cars[1].gate = mode === 'dodge' ? 1 : 0
    race.cars[1].powerTimer = mode === 'dodge' ? 0.45 : 0
    me.rough = mode === 'gravel'
    me.drifting = !me.rough
    me.grind = mode === 'rail' ? -1 : mode === 'alert' ? 1 : 0
    me.v = grid ? 0 : 56
    me.item = grid ? null : 'hop'
    race.projectiles =
      mode === 'alert'
        ? [{ id: 2, type: 'volley', s: me.s - 24, x: me.x, v: 96, life: 1.5, owner: race.cars[2].id }]
        : []
    hud.update(race, me, grid ? -120 : 321, controller)
    threat.update(race, me, 80, !$('pending').hidden)
    hud.message(grid ? '' : 'Hit MMMMMMMMMMMMMM')
  }
  document.body.dataset.motion = 'reduced'
  update('grid')
  window.raceTest = {
    hud,
    camera,
    flag: window.modules.crossing(),
    race,
    me,
    update,
    lift,
    log,
    ITEMS,
    POWERS
  }
  document.body.offsetHeight
  return document.fonts.ready.then(() => true)
}

function checkFinish(controller) {
  const { race, me, camera, hud } = window.raceTest
  const errors = []
  const panel = document.querySelector('.finish-cam')
  hud.update(race, me, 850, controller, 28.2)
  if (document.querySelector('[data-part=time]').textContent !== '29 s') errors.push('missing time limit')
  hud.update(race, me, 852, controller, 35.9)
  if (document.querySelector('[data-part=time]').textContent.endsWith('s')) errors.push('stale time limit')
  const { flag } = window.raceTest
  const rank = me.rank
  const tools = document.getElementById('tools').getBoundingClientRect()
  me.finish = race.time - 0.03
  camera.update(race, me, 29, controller)
  for (me.rank of [1, 2, 3, 8]) {
    flag.draw(me, 100)
    const sign = document.querySelector('.flag-time')
    for (const layer of [sign, sign.querySelector('b')]) {
      if (getComputedStyle(layer, '::before').backgroundImage === 'none')
        errors.push(['finish contrast', me.rank])
    }
    const r = sign.getBoundingClientRect()
    if (r.left < 0 || r.right > innerWidth || r.width === 0 || r.top < 0 || r.bottom > innerHeight * 0.45)
      errors.push(['flag cut off', r.x, r.y, r.width, r.height])
    if (r.right > tools.left && r.top < tools.bottom && r.left < tools.right && r.bottom > tools.top)
      errors.push(['flag over tools', r.right, tools.left, r.top, tools.bottom])
    if (!sign.textContent.includes('Personal best') || !sign.textContent.includes('P' + me.rank))
      errors.push('flag text')
    if (!document.getElementById('hud').hidden || !document.getElementById('touch').hidden)
      errors.push('live controls on the finish shot')
    flag.hide()
  }
  me.rank = rank
  me.finish = race.time - 4
  const name = race.cars[1].name
  race.cars[1].name = 'WMMMMMMMMMMMMM'
  const focus = camera.update(race, me, 31.4, controller)
  const box = panel.getBoundingClientRect()
  if (
    focus === me ||
    box.width === 0 ||
    box.left < 0 ||
    box.right > innerWidth ||
    box.bottom > innerHeight ||
    !document.getElementById('touch').hidden ||
    !document.getElementById('hud').hidden
  )
    errors.push('finish overlay width ' + box.width)
  if (!panel.querySelector('.fc-limit').textContent.includes('32 s')) errors.push('no deadline')
  const next = panel.querySelector('button:last-child')
  const hit = next.getBoundingClientRect()
  if (
    hit.width < 43.9 ||
    hit.height < 43.9 ||
    !next.contains(document.elementFromPoint(hit.x + hit.width / 2, hit.y + hit.height / 2))
  )
    errors.push(['next camera button', hit.width, hit.height])
  next.click()
  if (focus === camera.update(race, me, 31, controller)) errors.push('camera did not cycle')
  race.cars[1].name = name
  me.finish = null
  camera.reset()
  if (
    camera.update(race, me, 300, controller) !== me ||
    !panel.hidden ||
    document.getElementById('hud').hidden ||
    document.getElementById('touch').hidden
  )
    errors.push('wrong camera after rematch')
  return errors
}

function inspect(touch) {
  const { hud, update } = window.raceTest
  const failures = []
  for (const mode of ['race', 'rail', 'gravel', 'alert', 'gate', 'dodge', 'grid', 'slow', 'pad', 'custom']) {
    if (mode === 'custom') hud.keyboard({ boost: 'Num 7', use: 'Space', gas: 'Shift', drift: 'L', swap: 'N' })
    update(mode, mode === 'pad')
    const visible = selector =>
      [...document.querySelectorAll(selector)].filter(el => el.checkVisibility({ visibilityProperty: true }))
    if (mode === 'race' && innerWidth > 460 && !visible('.rh-gap').length) failures.push('race gap hidden')
    if (mode === 'grid' && visible('.rh-gap').length) failures.push('grid gap visible')
    if (!!visible('.rh-threat').length !== (mode === 'alert' || mode === 'dodge'))
      failures.push(mode + ' rear approach state')
    if (visible('#touch button').length !== (touch ? 6 : 0)) failures.push(mode + ' pedal count')
    if (!!visible('.stick-guide').length !== (touch && mode === 'grid')) failures.push(mode + ' steer guide')
    if (visible('.rh-flank').length !== (mode === 'grid' ? 0 : 2)) failures.push('blind side markers')
    if (mode === 'race' && innerWidth >= 760 && innerWidth / innerHeight >= 1.7) {
      // Projected car width scales with height on landscape screens.
      for (const arrow of visible('.rh-flank')) {
        const rect = arrow.getBoundingClientRect()
        const inset = Math.min(rect.right, innerWidth - rect.left)
        if (innerWidth / 2 - inset < innerHeight * 0.44)
          failures.push('approach warning over the rear quarter')
      }
    }
    if (mode === 'gate') {
      const badge = document.querySelector('.rh-passive[role=button]')
      if (!badge) failures.push('missing Shiftgate trigger')
      else {
        const r = badge.getBoundingClientRect()
        for (const y of [r.bottom - 43, r.bottom - 2])
          if (!badge.contains(document.elementFromPoint(r.left + 27, y))) failures.push('gate badge blocked')
      }
    }
    const regions = []
    for (const el of visible(
      '.rh-rank,.rh-gap,.rh-item,.rh-split,.rh-passive,.rh-status,.rh-sliding,.rh-drift-tip,.rh-wall,.rh-speed,.rh-flank,.rh-meter,.rh-boost,.rh-route,.rh-count:not(:empty),.rh-notice span:not(:empty),.rh-threat,#tools,#pending,#touch button:not(.stick),.stick-guide'
    )) {
      const name = el.id || el.dataset.part || el.classList[0] || el.parentNode.className
      const rect = el.getBoundingClientRect()
      if (rect.left < 0 || rect.top < 0 || rect.bottom > innerHeight + 0.1 || rect.right > innerWidth + 0.1)
        failures.push(mode + ' ' + name + ' clipped')
      for (const [before, box] of regions) {
        if (before === 'readout' && name === 'status') continue
        const w = Math.min(rect.right, box.right) - Math.max(rect.left, box.left)
        const h = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top)
        if (Math.min(w, h) > 1)
          failures.push(`${mode} ${before} & ${name} intersect by ${Math.ceil(w)} × ${Math.ceil(h)}`)
      }
      regions.push([name, rect])
    }
    for (const el of visible('.rh-boost'))
      if (el.scrollWidth > el.clientWidth + 1)
        failures.push([mode + ' boost label wider than meter', el.scrollWidth, el.clientWidth])
    const hints = visible('.race-hud kbd')
    if (hints.length !== (!touch || mode === 'pad' ? (mode === 'grid' ? 1 : 2) : 0))
      failures.push(mode + ' button hint count')
    if (mode === 'pad' && hints.map(el => el.textContent).join('') !== 'BA')
      failures.push('controller bindings')
    if (mode === 'custom') {
      if (!touch && hints.map(el => el.textContent).join('') !== 'SpaceNum 7')
        failures.push('custom keyboard hints')
      hud.keyboard()
    }
  }
  if (touch)
    for (const el of visibleButtons()) {
      if (Math.min(el.offsetWidth, el.offsetHeight) < 44) failures.push(el.className + ' target under 44px')
      const r = el.getBoundingClientRect()
      // Measure actual line boxes for text, including the paired button.
      if (el.textContent) {
        const range = document.createRange()
        range.selectNodeContents(el)
        for (const line of range.getClientRects()) {
          if (
            line.width > 1 &&
            (line.top < r.top || line.bottom > r.bottom || line.left < r.left || line.right > r.right)
          )
            failures.push(el.className + ' label clipped')
        }
      }
      const hit = document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5)
      if (!el.contains(hit)) failures.push(el.className + ' cannot be pressed')
      if (el.parentElement.id === 'touch' && el.className !== 'stick') {
        // The angled face must not take clicks from the next button.
        for (const x of [r.left + 1, r.right - 1])
          for (const y of [r.top + 1, r.bottom - 1]) {
            if (!el.contains(document.elementFromPoint(x, y)))
              failures.push(el.className + ' corner intercepted')
          }
      }
    }
  function visibleButtons() {
    return document.querySelectorAll('#touch button,#tools button')
  }
  return failures
}

// Forecast and server intentionally disagree. A predicted lead of 260 m
// cannot become an authoritative interval. Rank, name and bumper cues stay live.
function leaderChecks() {
  const { hud } = window.raceTest
  const { createRace } = window.modules
  const race = createRace([{ id: 'id', name: 'Driver' }], 'lido')
  const [me, rival] = race.cars
  const panel = document.querySelector('.rh-gap')
  const errors = []
  function present(s, t, gap = 180) {
    for (const [i, car] of race.cars.entries()) {
      car.rank = i + 1
      car.s = s - (i ? gap + 8 * i : 0)
      car.v = 60
    }
    const frame = { time: t, cars: race.cars.map((c, i) => ({ ...c, s: i ? s - gap : s })) }
    rival.s = s - (gap < 100 ? gap : 260)
    race.time = t + 0.06
    hud.update(race, me, 100, false, 300, frame)
  }
  function check(expected) {
    const reading = panel.querySelector('strong').textContent
    if (reading !== expected || panel.hidden) errors.push(expected + ' got ' + reading)
  }
  hud.reset()
  for (let i = 0; i <= 750; i++) present(i * 6, i / 10)
  check('0.00 s')
  if (panel.dataset.sector !== 'level' || !panel.querySelector('em').textContent.includes('Lap 1'))
    errors.push('previous sector missing')
  panel.closest('.race-hud').classList.add('rh-targeted')
  present(4500, 75)
  check('3.0 s')
  panel.closest('.race-hud').classList.remove('rh-targeted')
  present(4506, 75.1, 9)
  check('9 m')
  hud.reset()
  present(4512, 75.2)
  check('260 m')
  hud.reset()
  return errors
}

async function motion(page) {
  for (const [system, setting, visible] of [
    ['reduce', 'full', false],
    ['no-preference', 'reduced', false],
    ['no-preference', 'full', true]
  ]) {
    await page.emulateMedia({ reducedMotion: system })
    const result = await page.evaluate(setting => {
      const { hud, update } = window.raceTest
      document.body.dataset.motion = setting
      hud.reset()
      update()
      return {
        streaks: document.querySelector('.rh-lines').checkVisibility(),
        pulse: document.querySelector('[data-part=itemIcon]').getAnimations().length > 0
      }
    }, setting)
    assert.deepEqual(result, { streaks: visible, pulse: visible })
  }
}

function displays() {
  const { race, hud, me, ITEMS, POWERS } = window.raceTest
  const errors = []
  const el = part => document.querySelector('[data-part=' + part + ']')
  const value = part => el(part).textContent
  const original = { ...me }
  const draw = changes => {
    Object.assign(me, changes)
    hud.update(race, me, 234)
  }
  const pose = tick => hud.update(race, me, 234, false, Infinity, null, false, false, tick)
  const time = race.time
  Object.assign(me, { v: 40, item: null })
  pose(200)
  const pointer = el('pointer').getAttribute('transform')
  const start = value('time')
  const clockText = el('time').firstChild
  const speedText = el('speed').firstChild
  race.time += 0.1
  Object.assign(me, { v: 50, s: me.s + 5, item: 'hop' })
  pose(200)
  if (value('time') !== start || value('speed') !== '144' || el('pointer').getAttribute('transform') !== pointer)
    errors.push('repainted gauges while the software worker was busy')
  if (el('item').hidden || value('itemName') !== ITEMS.hop.name) errors.push('delayed item while drawing')
  pose(206)
  if (value('time') === start || value('speed') !== '180' || el('pointer').getAttribute('transform') === pointer)
    errors.push('missed gauges on the next software frame')
  if (el('time').firstChild !== clockText || el('speed').firstChild !== speedText)
    errors.push('replaced gauge text nodes between frames')
  hud.update(race, me, -60)
  pose(207)
  if (!el('count').matches(':empty')) errors.push('empty countdown still blocks race notices')
  race.time = time
  Object.assign(me, original)
  hud.reset()
  draw({})
  const originalCount = value('lapCount')
  race.oneLap = true
  draw({})
  if (value('lapCount') !== '/1') errors.push('stale sprint distance')
  delete race.oneLap
  draw({})
  if (value('lapCount') !== originalCount) errors.push('stale full-race distance')
  for (const [item, data] of Object.entries(ITEMS)) {
    draw({ item })
    if (value('itemName') !== data.name || !el('itemIcon').querySelector('img') || !value('instruction'))
      errors.push(item)
  }
  const guide = document.querySelector('.stick-guide')
  const button = document.querySelector('#touch .boost')
  hud.boostLabel('Boost + Drift', true, true)
  if (value('boostAction') !== 'Boost held' || button.getAttribute('aria-pressed') !== 'true')
    errors.push('latched boost')
  hud.boostLabel('Boost + Drift', true)
  hud.update(race, me, -121)
  const touch = matchMedia('(pointer: coarse)').matches
  if (value('status') !== (touch ? 'Hold Gas to go' : 'Hold W for speed')) errors.push('grid prompt')
  hud.update(race, me, -120, false, Infinity, null, true)
  if (value('status') !== 'Tap Boost once') errors.push('tap prompt')
  if (value('boostAction') !== 'Boost + Drift' || button.getAttribute('aria-pressed') !== 'false')
    errors.push('released boost')
  for (const action of ['Boost', 'Boost + Drift']) {
    hud.boostLabel(action)
    if (button.hasAttribute('aria-pressed')) errors.push('stale boost state')
    if (value('boostAction') !== action || document.querySelector('#touch .boost').textContent !== action)
      errors.push('paired action')
  }
  hud.update(race, me, -110, true)
  if (value('status') !== 'Hold RT for speed') errors.push('grid throttle')
  if (guide.checkVisibility()) errors.push('touch guide on controller')
  hud.update(race, me, -109, true, Infinity, null, true)
  if (value('status') !== 'Turn + hold X') errors.push('controller drift prompt')
  hud.update(race, me, -105, false, Infinity, null, true)
  const hint = matchMedia('(pointer: coarse)').matches ? 'Turn + Drift' : 'Turn + Space'
  if (value('status') !== hint) errors.push('drift prompt')
  draw({ item: null })
  if (guide.checkVisibility() !== touch) errors.push('steer guide after launch')
  document.body.dataset.training = 'steer'
  if (guide.checkVisibility()) errors.push('race guide in lesson')
  delete document.body.dataset.training
  if (!el('item').hidden || document.querySelector('#touch[data-loaded]')) errors.push('empty pickup')
  for (const [power, data] of Object.entries(POWERS)) {
    draw({ power })
    if (value('power') !== data.name || !el('ability').querySelector('svg')) errors.push(power)
  }
  draw({ active: false, power: 'clean', meter: 2, drifting: true, driftTime: 0.27 })
  if (value('status') !== 'Drifting' || el('ready').style.transform !== 'scaleX(0.5)') errors.push('charge')
  draw({ driftTime: 0.28 })
  if (value('status') !== 'Drift ready') errors.push('release')
  const charge = () => Number(el('status').style.getPropertyValue('--charge'))
  const ready = charge()
  draw({ driftTime: 1 })
  if (!(ready > 0 && ready < charge() && charge() < 1)) errors.push('drift meter')
  draw({ driftTime: 1.7 })
  if (value('status') !== 'Max drift' || charge() !== 1) errors.push('drift cap')
  if (value('reward') !== 'Release +1.65 s boost') errors.push('release amount ' + value('reward'))
  for (const grind of [-1, 1]) {
    draw({ grind, railTime: 0.2, crash: 0.2 })
    const hud = document.querySelector('.race-hud')
    if (hud.dataset.wall !== (grind < 0 ? 'left' : 'right') || value('status') !== 'Wall · speed loss')
      errors.push('missing wall penalty')
    if (!el('reward').hidden || hud.querySelector('.rh-drift-tip,.rh-slide,.rh-sliding'))
      errors.push('competing drift and wall cues')
    const direction = getComputedStyle(el('status')).flexDirection
    if (direction !== (grind < 0 ? 'row' : 'row-reverse')) errors.push('wall marker on wrong side')
    race.time += 0.31
    draw({ grind })
    if (value('status') !== (grind < 0 ? 'Steer right' : 'Steer left'))
      errors.push('continued rail contact needs a direction away from the wall')
    race.time -= 0.31
  }
  draw({ grind: 0, crash: 0, railTime: 0.05 })
  if (document.querySelector('[data-wall],.rh-wall')) errors.push('wall penalty after steering clear')
  draw({ railTime: 0 })
  if (value('status') !== 'Max drift' || el('reward').hidden) errors.push('drift failed to return')
  draw({ rough: true, muddy: true })
  if (value('status') !== 'Max drift' || !document.querySelector('.rh-rough')) errors.push('rough drift')
  draw({ drifting: false })
  if (value('status') !== 'water · slowing' || !el('status').classList.contains('rh-surface'))
    errors.push('water slowdown')
  const activeTrack = race.track
  const approach = { s: me.s, x: me.x }
  for (const [track, s, side, expected] of [
    ['spire', 555, -1, 'Bank'],
    ['spire', 700, 1, 'Fence'],
    ['spire', 700, -1, 'Bank'],
    ['caldera', 1450, 1, 'Rocks'],
    ['lido', 742, -1, 'Sand'],
    ['vale', 2450, 1, 'Fence'],
    ['delta', 555, -1, 'Wall']
  ]) {
    race.track = track
    draw({ s, grind: side, railTime: 0.2 })
    if (value('status') !== expected + ' · speed loss') errors.push(track + ' edge at ' + s + ' ' + value('status'))
    draw({ grind: 0, railTime: 0 })
  }
  race.track = 'caldera'
  hud.action({ type: 'impact', source: 'rail', s: 2462, x: 0.22, side: 1, strength: 0.8, time: race.time })
  draw({ s: 2478, x: 0.25, crash: 0.3, drifting: false })
  if (value('status') !== 'Ramp · speed loss') errors.push('missed the timber ramp after a late strike')
  race.time += 0.6
  race.track = activeTrack
  draw({ ...approach, crash: 0 })
  race.time -= 0.6
  for (const [track, surface, location] of [
    ['lido', 'mud', approach],
    ['lido', 'sand', { s: 700, x: -6 }],
    ['spire', 'earth', { s: 254, x: -6 }],
    ['caldera', 'sand', approach],
    ['caldera', 'ash', { s: 2643, x: -4.4 }],
    ['spire', 'scree', { s: 1343, x: -2.4 }]
  ]) {
    race.track = track
    draw(location)
    if (value('status') !== surface + ' · slowing')
      errors.push(track + ' ' + location.s + ' expected ' + surface + ', saw ' + value('status'))
  }
  race.track = activeTrack
  draw({ ...approach, power: 'trail' })
  if (value('status') !== 'Full grip' || document.querySelector('.rh-rough,.rh-surface'))
    errors.push('Mudlark should keep grip')
  draw({ power: 'clean', muddy: false })
  if (value('status') !== 'gravel · slowing') errors.push('gravel slowdown')
  draw({ crash: 0.2 })
  if (value('status') !== 'Impact' || el('status').classList.contains('rh-surface')) errors.push('rough impact')
  draw({ rough: false })
  if (document.querySelector('.rh-rough,.rh-surface')) errors.push('stale surface penalty')
  if (value('status') !== 'Impact') errors.push('impact')
  hud.action({ type: 'impact', source: 'rail', side: -1, strength: 0.8, time: race.time })
  draw({ crash: 0.3, drifting: false })
  if (!document.querySelector('[data-wall=left]') || value('status') !== 'Wall · speed loss')
    errors.push('hard strike missing between snapshots')
  race.time += 0.6
  draw({ crash: 0 })
  race.time -= 0.6
  if (document.querySelector('[data-wall]')) errors.push('stale strike')
  draw({ crash: 0, item: 'bolt' })
  if (!document.querySelector('#touch[data-loaded]')) errors.push('pickup loaded')
  hud.message('')
  draw({ item: 'shield', turbo: 2.54, drifting: true, driftTime: 0.7 })
  if (value('status') !== 'Drift ready' || el('free').hidden || !value('free').includes('2.6 s'))
    errors.push('free boost hidden while drifting')
  hud.action({ type: 'use', item: 'shield' })
  if (!value('notice').includes('Block to boost')) errors.push('shield cue')
  hud.action({ type: 'block', item: 'bolt' })
  if (!value('notice').includes('Parry boost')) errors.push('parry cue')
  hud.action({ type: 'hit', item: 'pulse', time: 101 }, 'Kira')
  hud.action({ type: 'hit', item: 'pulse', time: 101 }, 'Kai')
  hud.action({ type: 'power', item: 'sting', gain: 5 })
  hud.message('Drift boost')
  if (!value('notice').includes('Hit 2 rivals')) errors.push('multi-hit reward overwritten')
  draw({ turbo: 0, drifting: false, boost: 0, boosting: false, shield: 0 })
  if (!el('free').hidden || !value('status').startsWith('Ready at')) errors.push('spent tank')
  draw({ boost: 16.9 })
  if (!el('boostReady').hidden) errors.push('boost below ignition')
  draw({ boost: 17 })
  if (el('boostReady').hidden || !document.querySelector('#touch[data-armed]')) errors.push('boost ready')
  for (const key of ['hit', 'braking', 'turbo', 'boosting']) {
    draw({ [key]: 1 })
    if (!el('boostReady').hidden) errors.push('ready during ' + key)
    draw({ [key]: 0 })
  }
  for (const [v, hint] of [
    [10, 'Reach 58 km/h'],
    [50, 'Turn into bend']
  ]) {
    me.v = v
    hud.update(race, me, 234, false, Infinity, null, true, true)
    if (value('status') !== hint) errors.push('drift coaching ' + hint)
  }
  draw({ power: 'pack', active: false })
  const idle = value('effect')
  draw({ active: true })
  if (!idle || !value('effect').includes('km/h') || !el('passive').classList.contains('rh-active'))
    errors.push('proximity effect')
  hud.reset()
  if (!el('item').hidden || value('notice') || document.querySelector('#touch[data-loaded]'))
    errors.push('stale rewards')
  Object.assign(me, original)
  return errors
}

async function gestures(page) {
  for (const name of ['Steering joystick', 'Brake', 'Drift', 'Item', 'Boost + Drift']) {
    assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, 'control name for ' + name)
  }
  const touch = await page.context().newCDPSession(page)
  const send = async (type, touchPoints = []) => {
    await touch.send('Input.dispatchTouchEvent', { type, touchPoints })
    // Chromium can coalesce moves and releases until the next frame.
    if (type !== 'touchStart')
      await page.evaluate(
        () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      )
  }
  const down = () =>
    page.locator('#touch [data-pressed]').evaluateAll(buttons => buttons.map(el => el.className))
  const log = () =>
    page.evaluate(() =>
      window.raceTest.log
        .splice(0)
        .map(([k, on]) => k + (on ? '+' : '-'))
        .sort()
    )
  const centre = async (name, id = 1) => {
    const r = await page.locator('#touch .' + name).boundingBox()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }
  }
  const middle = await centre('stick', 0)
  const radius = (await page.locator('#touch .stick-dial').boundingBox()).width * 0.34
  const at = (x, y = 0) => ({ ...middle, x: middle.x + x * radius, y: middle.y + y })
  const steer = () => page.evaluate(() => window.steering)
  const gas = await centre('gas')
  const drift = await centre('drift')
  const boost = await centre('boost')
  const item = await centre('use')
  const brake = await centre('brake', 0)

  const { width, height } = page.viewportSize()
  const dial = page.locator('.stick-dial')
  const guide = page.locator('.stick-guide')
  await page.evaluate(() => window.raceTest.update('grid'))
  if (await guide.count()) {
    assert.ok(await guide.isVisible())
    const tap = await centre('stick-guide', 0)
    await send('touchStart', [tap])
    assert.deepEqual(await down(), ['stick'])
    assert.ok(await guide.isHidden())
    await send('touchEnd')
    assert.ok(await guide.isVisible())
  }
  for (const [x, y] of [
    [17, 44],
    [width * 0.47, height * 0.74],
    [width * 0.19, height - 14]
  ]) {
    const point = { x, y, id: 0 }
    await send('touchStart', [point, gas])
    assert.equal(await steer(), 0)
    const r = await dial.boundingBox()
    assert.ok(Math.abs(r.x + r.width / 2 - x) < 1 && Math.abs(r.y + r.height / 2 - y) < 1)
    await send('touchMove', [{ ...point, x: x + radius + 3 }, gas])
    assert.equal(await steer(), 1)
    await send('touchEnd', [point])
    assert.equal(await steer(), 0)
    assert.ok(await guide.isHidden(), 'no repeat prompt after steering')
    assert.deepEqual(await down(), ['gas'])
    await send('touchEnd')
    assert.deepEqual(await log(), ['gas+', 'gas-'])
  }
  await send('touchStart', [{ x: width * 0.61, y: height * 0.42, id: 0 }])
  assert.deepEqual(await down(), [])
  await send('touchEnd')
  for (const end of ['touchEnd', 'touchCancel', 'pause']) {
    await send('touchStart', [middle, boost])
    assert.equal(await steer(), 0)
    await send('touchMove', [at(0.06, -16), boost])
    assert.equal(await steer(), 0)
    await send('touchMove', [at(0.55), boost])
    const partial = await steer()
    assert.ok(partial > 0.3 && partial < 0.55)
    await send('touchMove', [at(-0.55), boost])
    assert.ok(Math.abs((await steer()) + partial) < 0.04)
    await send('touchMove', [at(1.8, -105), boost])
    assert.equal(await steer(), 1)
    assert.deepEqual(await down(), ['stick', 'boost'])
    assert.deepEqual(await log(), ['boost+'])
    await send('touchMove', [middle, boost])
    assert.equal(await steer(), 0)
    await send('touchMove', [at(-1.1), boost])
    assert.equal(await steer(), -1)
    if (end === 'pause') await page.evaluate(() => window.raceTest.lift())
    await send(end === 'pause' ? 'touchEnd' : end)
    assert.deepEqual(await down(), [])
    assert.equal(await steer(), 0)
    assert.deepEqual(await log(), end === 'pause' ? [] : ['boost-'])
  }
  // One thumb can change its steering angle while the other slides from
  // the gas to drift or boost. Crossing an unrelated item never fires it.
  await send('touchStart', [middle, gas])
  assert.deepEqual(await log(), ['gas+'])
  await send('touchMove', [at(-1.1), drift])
  assert.deepEqual(await log(), ['drift+'])
  assert.deepEqual(await down(), ['stick', 'drift', 'gas'])
  await send('touchMove', [at(0.6), item])
  assert.deepEqual(await log(), [])
  assert.ok((await steer()) > 0.4)
  await send('touchMove', [at(1.1), gas])
  assert.deepEqual(await log(), ['drift-'])
  await send('touchMove', [at(1.1), boost])
  assert.deepEqual(await log(), ['boost+'])
  await send('touchCancel')
  assert.deepEqual(await log(), ['boost-', 'gas-'])
  assert.equal(await steer(), 0)
  assert.deepEqual(await down(), [])

  // Reaching across Boost to Brake must slow the car. Keep steering
  // with the other hand, pass over Item and return without lifting.
  const stop = { ...brake, id: gas.id }
  await send('touchStart', [middle, gas])
  await send('touchMove', [at(-1.1), boost])
  assert.deepEqual(await log(), ['boost+', 'gas+'])
  await send('touchMove', [at(-1.1), stop])
  assert.equal(await steer(), -1)
  assert.deepEqual(await log(), ['boost-', 'brake+', 'gas-'])
  assert.deepEqual(await down(), ['stick', 'brake'])
  await send('touchMove', [middle, item])
  assert.deepEqual(await log(), [])
  await send('touchMove', [middle, gas])
  assert.deepEqual(await log(), ['brake-', 'gas+'])
  await send('touchMove', [middle, drift])
  await send('touchMove', [middle, stop])
  assert.deepEqual(await log(), ['brake+', 'drift+', 'drift-', 'gas-'])
  await send('touchCancel')
  assert.deepEqual(await log(), ['brake-'])
  assert.deepEqual(await down(), [])

  // A second finger on the pad cannot steal ownership. A pedal dragged
  // across the steering zone must also leave steering alone.
  const left = at(-1.1),
    other = { ...at(1.1), id: 2 }
  await send('touchStart', [middle])
  await send('touchMove', [left])
  await send('touchStart', [left, other])
  assert.equal(await steer(), -1)
  await send('touchEnd', [other])
  assert.equal(await steer(), -1)
  await send('touchEnd')
  assert.equal(await steer(), 0)
  await send('touchStart', [brake])
  await send('touchMove', [left])
  assert.equal(await steer(), 0)
  await send('touchEnd')
  assert.deepEqual(await log(), ['brake+', 'brake-'])
  await send('touchStart', [gas, { ...gas, x: gas.x + 8, id: 2 }])
  assert.deepEqual(await log(), ['gas+', 'gas+'])
  await send('touchEnd', [gas])
  assert.deepEqual(await down(), ['gas'])
  assert.deepEqual(await log(), ['gas-'])
  await send('touchEnd')
  assert.deepEqual(await down(), [])
  assert.deepEqual(await log(), ['gas-'])
}

let browser
try {
  const errors = []
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  for (const hasTouch of [false, true]) {
    const page = await browser.newPage({ hasTouch })
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForFunction(() => window.modules)
    const requests = []
    page.on('request', req => {
      const path = new URL(req.url()).pathname
      if (path.startsWith('/items/')) requests.push(path)
    })
    await page.evaluate(setup)
    await page.waitForFunction(
      n =>
        performance.getEntriesByType('resource').filter(e => new URL(e.name).pathname.startsWith('/items/'))
          .length >= n,
      RACE_ITEMS.length
    )
    assert.deepEqual(requests.sort(), RACE_ITEMS.map(name => '/items/' + name + '.webp').sort())
    // No task turn or network round trip between acquiring an item and seeing its art.
    assert.deepEqual(
      await page.evaluate(items => {
        const { hud, race, me, update } = window.raceTest
        const missing = items.filter(name => {
          me.item = name
          hud.update(race, me, 321)
          const image = document.querySelector('[data-part=itemIcon] img')
          return !(image?.src.endsWith('/' + name + '.webp') && image.complete && image.naturalWidth)
        })
        update()
        return missing
      }, RACE_ITEMS),
      []
    )
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      const failures = await page.evaluate(inspect, hasTouch)
      failures.push(...(await page.evaluate(checkFinish, !hasTouch)))
      if (failures.length) errors.push([width, height, hasTouch, ...failures])
    }
    assert.deepEqual(await page.evaluate(displays), [])
    if (hasTouch) {
      const session = await page.context().newCDPSession(page)
      for (const [width, height, insets] of [
        [390, 844, { top: 47, bottom: 34 }],
        [844, 390, { left: 47, right: 47, bottom: 21 }]
      ]) {
        await page.setViewportSize({ width, height })
        await session.send('Emulation.setSafeAreaInsetsOverride', { insets })
        const failures = await page.evaluate(inspect, true)
        if (failures.length) errors.push([width, height, 'safe area', ...failures])
      }
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
      for (const [width, height] of [
        [844, 390],
        [390, 844]
      ]) {
        await page.setViewportSize({ width, height })
        await gestures(page)
      }
      await page.evaluate(() => {
        const { race, me, update } = window.raceTest
        Object.assign(me, { s: 18, x: 0, rank: 2 })
        for (const car of race.cars.slice(2)) car.s = -120
        Object.assign(race.cars[1], { s: 34, x: 0, v: 50, rank: 1 })
        update('gate')
      })
      assert.equal(await page.locator('.rh-passive').getAttribute('aria-disabled'), 'false')
      await page.locator('.rh-passive').tap({ timeout: 3000 })
      assert.equal(await page.evaluate(() => window.gateTaps), 1)
      await page.evaluate(() => window.raceTest.update('race'))
      assert.equal(await page.locator('.rh-passive[role=button]').count(), 0)
    }
    await motion(page)
    assert.deepEqual(await page.evaluate(leaderChecks), [])
    await page.close()
  }
  assert.deepEqual(errors, [])
  console.log(
    'HUD geometry and gestures pass across ' + sizes.length + ' resolutions with and without touch.'
  )
} finally {
  await browser?.close()
  await server.close()
}
