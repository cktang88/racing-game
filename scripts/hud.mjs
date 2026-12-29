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
        const start = src.indexOf('import { createWorld }')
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
  const lift = touchButtons($('touch'), boostCaption(settings), (...a) => log.push(a))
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
  for (const mode of ['race', 'alert', 'gate', 'dodge', 'grid', 'slow', 'pad', 'custom']) {
    if (mode === 'custom') hud.keyboard({ boost: 'Num 7', use: 'Space', gas: 'Shift', drift: 'L', swap: 'N' })
    update(mode, mode === 'pad')
    const visible = selector =>
      [...document.querySelectorAll(selector)].filter(el => el.checkVisibility({ visibilityProperty: true }))
    if (mode === 'race' && innerWidth > 460 && !visible('.rh-gap').length) failures.push('race gap hidden')
    if (mode === 'grid' && visible('.rh-gap').length) failures.push('grid gap visible')
    if (!!visible('.rh-threat').length !== (mode === 'alert' || mode === 'dodge'))
      failures.push(mode + ' rear approach state')
    if (visible('#touch button').length !== (touch ? 7 : 0)) failures.push(mode + ' pedal count')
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
      '.rh-rank,.rh-gap,.rh-item,.rh-split,.rh-passive,.rh-status,.rh-sliding,.rh-drift-tip,.rh-speed,.rh-flank,.rh-meter,.rh-boost,.rh-route,.rh-count:not(:empty),.rh-notice span:not(:empty),.rh-threat,#tools,#pending,#touch button'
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
      if (el.parentElement.id === 'touch') {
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
  for (const [item, data] of Object.entries(ITEMS)) {
    draw({ item })
    if (value('itemName') !== data.name || !el('itemIcon').querySelector('img') || !value('instruction'))
      errors.push(item)
  }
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
  hud.update(race, me, -109, true, Infinity, null, true)
  if (value('status') !== 'Turn + hold X') errors.push('controller drift prompt')
  hud.update(race, me, -105, false, Infinity, null, true)
  const hint = matchMedia('(pointer: coarse)').matches ? 'Turn + Drift' : 'Turn + Space'
  if (value('status') !== hint) errors.push('drift prompt')
  draw({ item: null })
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
  draw({ drifting: false, crash: 0.2 })
  if (value('status') !== 'Impact') errors.push('impact')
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
  for (const [v, hint] of [[10, 'Reach 58 km/h'], [50, 'Turn into bend']]) {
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
  for (const name of ['Steer left', 'Steer right', 'Brake', 'Drift', 'Item', 'Boost + Drift']) {
    assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, 'control name for ' + name)
  }
  const touch = await page.context().newCDPSession(page)
  const points = await page.locator('#touch .right, #touch .boost').evaluateAll(buttons =>
    buttons.map((button, id) => {
      const r = button.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }
    })
  )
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
  for (const end of ['touchEnd', 'touchCancel', 'pause']) {
    await send('touchStart', points)
    assert.deepEqual(await down(), ['right', 'boost'])
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll('#touch [data-pressed]')].every(
          el => getComputedStyle(el, '::before').backgroundColor === 'rgb(255, 255, 255)'
        )
      )
    )
    assert.deepEqual(await log(), ['boost+', 'right+'])
    if (end === 'pause') await page.evaluate(() => window.raceTest.lift())
    await send(end === 'pause' ? 'touchEnd' : end)
    assert.deepEqual(await down(), [])
    assert.deepEqual(await log(), end === 'pause' ? [] : ['boost-', 'right-'])
  }
  // Steer across the seam with the same thumb while holding boost. The
  // other controls must never follow the thumb onto an unrelated pedal.
  const centre = name =>
    page.locator('#touch .' + name).evaluate(button => {
      const r = button.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 0 }
    })
  const left = await centre('left')
  const brake = await centre('brake')
  const [right, boost] = points
  const gas = { ...(await centre('gas')), id: 1 }
  const drift = { ...(await centre('drift')), id: 1 }
  const item = { ...(await centre('use')), id: 1 }
  // Two thumbs can steer, accelerate and drift simultaneously. Returning
  // to gas releases only the drift. Passing the item never fires it.
  await send('touchStart', [left, gas])
  assert.deepEqual(await log(), ['gas+', 'left+'])
  await send('touchMove', [left, drift])
  assert.deepEqual(await log(), ['drift+'])
  assert.deepEqual(await down(), ['left', 'drift', 'gas'])
  await send('touchMove', [right, item])
  assert.deepEqual(await log(), ['right+'])
  await send('touchMove', [right, gas])
  assert.deepEqual(await log(), ['drift-'])
  assert.deepEqual(await down(), ['right', 'gas'])
  await send('touchMove', [right, boost])
  assert.deepEqual(await log(), ['boost+'])
  await send('touchCancel')
  assert.deepEqual(await log(), ['boost-', 'gas-', 'right-'])
  assert.deepEqual(await down(), [])
  for (const end of ['touchEnd', 'touchCancel', 'pause']) {
    await send('touchStart', [left, boost])
    assert.deepEqual(await log(), ['boost+', 'left+'])
    await send('touchMove', [right, boost])
    assert.deepEqual(await down(), ['right', 'boost'])
    const held = await page.evaluate(() => window.raceTest.log[0]?.[2])
    assert.deepEqual(await log(), ['right+'])
    await send('touchMove', [brake, boost])
    assert.deepEqual(await log(), [])
    await send('touchMove', [left, boost])
    assert.deepEqual(await down(), ['left', 'boost'])
    assert.equal(await page.evaluate(() => window.raceTest.log[0]?.[2]), held)
    assert.deepEqual(await log(), ['left+'])
    await send('touchMove', [right, boost])
    assert.deepEqual(await log(), ['right+'])
    if (end === 'pause') await page.evaluate(() => window.raceTest.lift())
    await send(end === 'pause' ? 'touchEnd' : end)
    assert.deepEqual(await down(), [])
    assert.deepEqual(await log(), end === 'pause' ? [] : ['boost-', 'right-'])
  }
  // Crossing onto an occupied arrow leaves both presses live. Wiggles
  // at the seam and motion onto steering from a pedal don't steer.
  const other = { ...right, id: 2 }
  const seam = { ...left, x: (left.x + right.x) / 2 + 3 }
  await send('touchStart', [left, other])
  assert.deepEqual(await log(), ['left+', 'right+'])
  await send('touchMove', [seam, other])
  assert.deepEqual(await log(), [])
  await send('touchMove', [right, other])
  assert.deepEqual(await log(), ['right+'])
  await send('touchEnd', [right])
  assert.deepEqual(await down(), ['right'])
  assert.deepEqual(await log(), ['right-'])
  await send('touchEnd')
  assert.deepEqual(await log(), ['right-'])
  await send('touchStart', [brake])
  await send('touchMove', [left])
  await send('touchEnd')
  assert.deepEqual(await log(), ['brake+', 'brake-'])
  // Releasing a second finger on one steering pad must leave the first held.
  await send('touchStart', [points[0], { ...points[0], x: points[0].x + 8, id: 2 }])
  assert.deepEqual(await log(), ['right+', 'right+'])
  await send('touchEnd', [points[0]])
  assert.deepEqual(await down(), ['right'])
  assert.deepEqual(await log(), ['right-'])
  await send('touchEnd')
  assert.deepEqual(await down(), [])
  assert.deepEqual(await log(), ['right-'])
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
