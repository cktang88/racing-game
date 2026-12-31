// Mount the production menu functions with the game's real fonts, icons and
// CSS without building a 3D scene for every screen size.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const output = 'artifacts/menus'
const widths = [
  [320, 568],
  [360, 640],
  [390, 844],
  [430, 932],
  [568, 320],
  [667, 375],
  [844, 390],
  [740, 720],
  [960, 540],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080]
]
const server = await createServer({
  cacheDir: 'artifacts/menus/cache',
  configFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'menu-layout-test',
      enforce: 'pre',
      transform(src, file) {
        if (!file.endsWith('/client/main.js')) return
        const start = src.indexOf('import { openRenderer }')
        assert.ok(start > 0, 'Load the same fonts as main')
        return (
          src.slice(0, start) +
          "import './replay.css';import * as ui from './menu.js';import {preferences} from './preferences.js';window.renderUI={ui,settings:preferences('')};document.querySelector('#loading').hidden=true"
        )
      }
    }
  ]
})
await server.listen()
let browser
try {
  const errors = []
  await mkdir(output, { recursive: true })
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  const page = await browser.newPage({ hasTouch: true })
  page.on('pageerror', err => errors.push(err.message))
  page.on('response', r => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.renderUI)
  await page.evaluate(async () => {
    const { ui, settings } = window.renderUI
    const { TRACKS } = await import('/shared/track.js')
    const { lapsFor } = await import('/shared/tuning.js')
    const { editKeyboard } = await import('/client/keyboard.js')
    const { controls, initial, neighbor } = await import('/client/gamepad.js')
    const driver = {
      name: 'MMMMMMMMMMMMMM',
      track: 'nami',
      power: 'pursuit',
      model: 'pursuit',
      color: '#ffd320',
      chassis: 'street',
      aero: 'wing',
      finishStyle: 'chrome',
      livery: 'stripes',
      decal: 'seven'
    }
    const roster = Array.from({ length: 8 }, (_, id) => ({ ...driver, id: String(id) }))
    const records = Object.fromEntries(Object.keys(TRACKS).map(k => [k, { races: 0 }]))
    Object.assign(records.nami, {
      races: 7,
      sprintBest: 61.592,
      best: 235.923,
      lap: 54.102,
      passes: 9,
      podiums: 2,
      wins: 1
    })
    const pings = Object.fromEntries(roster.map((p, i) => [p.id, [12, 48, 96, 141, 203, 388, 1250, 31][i]]))
    const room = { track: 'caldera', code: 'ABCD2', players: roster, pings }
    const botRoom = {
      ...room,
      players: roster.slice(0, 2),
      fillBots: true,
      botLevels: ['sport', 'sport', 'tour', 'sport', 'pro', 'legend', 'sport', 'tour']
    }
    ui.tools(driver, false, false)
    const modal = document.getElementById('modal')
    const results = roster.map((car, i) => ({
      ...car,
      color: i ? '#10111a' : car.color,
      rank: i + 1,
      finish: 197.005 + i * 0.3,
      bot: i > 1,
      stats: {
        laps: [51 + i * 0.3, 49, 48.005, 49],
        passes: 12,
        hits: 0,
        drifts: 14,
        jumps: 4,
        cuts: 3,
        blocks: 0
      }
    }))
    const round = results.map(c => ({ rank: c.rank, time: c.finish }))
    const cup = { rounds: [round], order: ['lido', 'caldera', 'nami'], difficulty: 'legend' }
    const series = { cup: { ...cup, rounds: [round, round, round] }, race: { track: 'nami', cars: results } }
    const screens = {
      home: () => ui.home(driver),
      solo: () => ui.solo('nami', 'legend', cup, { legend: 4 }),
      'solo-new': () => ui.solo('caldera', 'tour', null, {}),
      garage: () => ui.garage(driver),
      'garage-model': () => ui.garage(driver, { view: 'hero', tool: 'model', pin: 'pack' }),
      'garage-compare': () =>
        ui.garage(driver, { view: 'hero', tool: 'model', compare: true, pin: 'estate' }),
      'garage-color': () => ui.garage(driver, { view: 'hero', tool: 'color' }),
      'garage-paint': () =>
        ui.garage({ ...driver, color: '#cbfa22', accent: '#cc075d' }, { view: 'hero', tool: 'accent' }),
      'garage-livery': () => ui.garage(driver, { view: 'roof', tool: 'livery' }),
      'garage-decal': () => ui.garage(driver, { view: 'side', tool: 'decal' }),
      'garage-wheels': () => ui.garage(driver, { view: 'wheel', tool: 'wheelStyle' }),
      'garage-slots': () =>
        ui.garage(
          driver,
          { view: 'hero', tool: 'slots', confirm: 0 },
          Array(4).fill({ ...driver, model: 'pack', chassis: 'six', power: 'rebound' })
        ),
      'garage-inspect': () => ui.garage(driver, { view: 'hero', full: true }),
      multi: () => ui.friends('', 'caldera'),
      lobby: () => ui.lobby(room, '0'),
      'lobby-guest': () => ui.lobby(room, '6', '0'),
      'lobby-bots': () => ui.lobby(botRoom, '0'),
      'lobby-bots-guest': () => ui.lobby(botRoom, '1', '0'),
      'results-clear': () =>
        ui.results(
          results.map((car, i) =>
            i ? car : { ...car, finish: 164.58, stats: { ...car.stats, laps: [43, 41, 40.275, 40.305] } }
          ),
          '0',
          '0',
          records,
          { difficulty: 'tour' },
          true
        ),
      'results-sprint': () =>
        ui.results(
          results.map((car, i) => ({
            ...car,
            oneLap: true,
            finish: 61.592 + i * 0.3,
            stats: { ...car.stats, laps: [61.592 + i * 0.3] }
          })),
          '0',
          '0',
          records,
          { difficulty: 'legend' },
          true
        ),
      'results-series': () => ui.results(results, '0', '0', records, series, true),
      'results-relay': () =>
        ui.results(
          results.map((car, i) => (i ? car : { ...car, assisted: true })),
          '0',
          '0',
          records,
          null,
          true
        ),
      'results-guest': () => ui.results(results, '1', '0', records, null, true),
      'results-champion': () => {
        ui.results(results, '0', '0', records, series, true)
        ui.modal('standings', driver, null, records, settings, false, series)
      }
    }
    screens.keyboard = () => {
      ui.modal('keyboard', driver, null, records, settings, false)
      editKeyboard(modal, settings, () => {})
    }
    for (const name of ['rivals', 'circuits', 'abilities', 'help', 'name', 'pause']) {
      screens[name] = () =>
        ui.modal(name, driver, null, records, settings, false, { cup, race: { track: 'nami' } })
    }
    screens['settings-loading'] = () => ui.modal('settings', driver, null, records, settings, false)
    screens.settings = () => {
      document.body.dataset.renderer = 'webgl'
      document.body.dataset.adapter = 'cpu'
      ui.modal('settings', driver, null, records, settings, false, { quality: 'speed', fps: 119.9 })
      delete document.body.dataset.renderer
      delete document.body.dataset.adapter
    }
    screens['circuits-solo'] = () => {
      document.body.dataset.view = 'solo'
      ui.modal('circuits', driver, null, records, settings, false)
    }
    screens['pause-training'] = () =>
      ui.modal('pause', driver, null, records, settings, false, { training: true })
    screens.exit = () => ui.modal('exit', driver, null, records, settings, false)
    screens['name-load'] = () => {
      document.body.dataset.storage = 'tab'
      document.body.dataset.view = 'home'
      ui.modal('name', driver, null, records, settings, false)
    }
    screens.restore = () =>
      ui.modal('restore', driver, null, records, settings, false, {
        driver,
        slots: [null, driver, null, null],
        records,
        series: cup
      })
    window.menuViews = Object.keys(screens)
    window.switchView = async name => {
      if (modal.open) modal.close()
      document.body.dataset.motion = name.startsWith('results-') ? 'reduced' : 'full'
      document.body.dataset.view = name.split('-')[0]
      document.body.dataset.storage = name === 'solo' ? 'tab' : 'local'
      document.body.dataset.inspection = name === 'garage-inspect' ? 'full' : 'edit'
      screens[name]()
      const panel = modal.open ? modal : document.querySelector('.panel, .results')
      if (panel) panel.scrollTop = 0
      await document.fonts.ready
      const issues = []
      if (modal.open) {
        const close = modal.querySelector(':scope > [data-act="close"]')
        const box = close.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        if (!close.contains(hit)) issues.push('Close button covered by ' + hit?.tagName)
      }
      if (panel && panel.scrollWidth - panel.clientWidth > 1)
        issues.push('horizontal overflow ' + (panel.scrollWidth - panel.clientWidth))
      const owner = panel || document.getElementById('menu')
      const parts = document.querySelector('.bay-scroll')
      if (parts && parts.scrollWidth - parts.clientWidth > 1)
        issues.push('menu spills ' + (parts.scrollWidth - parts.clientWidth))
      for (const b of owner.querySelectorAll('button,input,.action')) {
        const box = b.getBoundingClientRect()
        if (!box.height || !box.width) continue
        if (box.left < -2 || box.right > innerWidth + 2)
          issues.push('button ' + (b.dataset.act ?? b.className) + ' extends off screen')
      }
      if (name === 'settings-loading' && !panel.textContent.includes('Starting graphics…')) {
        issues.push('graphics label while loading')
      }
      if (name === 'settings' && !panel.textContent.includes('Last drive · Performance · 120 FPS')) {
        issues.push('missing recent frame rate')
      }
      if (name === 'solo' || name === 'solo-new') {
        const choices = owner.querySelectorAll('.race-lengths button')
        if (choices.length !== 2) issues.push('missing race length')
        for (const choice of choices) {
          const box = choice.getBoundingClientRect()
          const label = choice.querySelector('span')
          if (box.top < 0 || box.bottom > innerHeight || label.scrollWidth > label.clientWidth + 1)
            issues.push('clipped ' + choice.dataset.act + ' choice')
        }
      }
      // Every choice must have a route from the initial focus using just
      // four directions. Do not rely on Tab or shoulder buttons as a fallback.
      if (
        [
          'home',
          'solo',
          'solo-new',
          'multi',
          'lobby',
          'lobby-guest',
          'lobby-bots',
          'lobby-bots-guest',
          'results-guest',
          'results-series',
          'results-sprint',
          'results-clear',
          'rivals',
          'restore',
          'pause',
          'pause-training',
          'exit',
          'settings',
          'keyboard',
          'name-load',
          'circuits',
          'circuits-solo',
          'abilities'
        ].includes(name)
      ) {
        const items = controls(modal.open ? modal : document.body)
        const start = initial(items, name.split('-')[0])
        if (!start) issues.push('no initial control')
        const reached = new Set(start ? [start] : [])
        for (const item of reached) {
          for (const dir of [-2, -1, 1, 2]) {
            if (item.type === 'range' && Math.abs(dir) === 1) continue
            const next = neighbor(items, item, dir)
            if (next) reached.add(next)
          }
        }
        for (const item of items) {
          if (!reached.has(item))
            issues.push('unreachable control ' + (item.dataset.act || item.id || item.outerHTML.slice(0, 80)))
        }
      }
      if (name === 'pause' || name === 'pause-training' || name === 'exit') {
        if (modal.scrollHeight > modal.clientHeight + 1) issues.push('race controls need scrolling')
        for (const button of modal.querySelectorAll('.action')) {
          const r = button.getBoundingClientRect()
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          if (r.height < 44 || !button.contains(hit)) issues.push('blocked race action ' + button.dataset.act)
        }
      }
      if (
        name === 'restore' &&
        innerWidth >= 520 &&
        innerHeight >= 320 &&
        modal.scrollHeight > modal.clientHeight + 1
      )
        issues.push('save confirmation needs scrolling')
      if (parts) {
        const tools = document.querySelectorAll('.bay-tools button')
        if (tools.length !== 10) issues.push('missing garage tools')
        for (const el of tools) {
          const box = el.getBoundingClientRect()
          if (!el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)))
            issues.push('blocked tool ' + el.dataset.bay)
        }
      }
      if (name === 'garage-model' || name === 'garage-compare') {
        const items = controls(document.body)
        const start = initial(items, 'garage')
        const reached = new Set([start])
        for (const item of reached)
          for (const dir of [-1, 1, -2, 2]) {
            if (item.type === 'range' && Math.abs(dir) === 1) continue
            const next = neighbor(items, item, dir)
            if (next) reached.add(next)
          }
        for (const item of parts.querySelectorAll('button'))
          if (!reached.has(item))
            issues.push('No controller route to ' + (item.dataset.bay || item.dataset.act))
        for (const row of parts.querySelectorAll('.bay-duel')) {
          const box = row.getBoundingClientRect()
          for (const el of row.children) {
            const child = el.getBoundingClientRect()
            if (
              child.top < box.top - 1 ||
              child.bottom > box.bottom + 1 ||
              child.right > box.right + 1 ||
              el.clientWidth + 1 < el.scrollWidth
            ) {
              issues.push(row.textContent + ' overflows ' + Math.ceil(child.height) + ' in ' + box.height)
              break
            }
          }
        }
        if (parts.scrollHeight > parts.clientHeight + 1)
          issues.push('Stats clipped by ' + (parts.scrollHeight - parts.clientHeight) + ' px')
      }
      if (name === 'home') {
        const modes = owner.querySelector('nav').getBoundingClientRect()
        const title = owner.querySelector('h1').getBoundingClientRect()
        const setup = owner.querySelector('.spec').getBoundingClientRect()
        if (title.bottom > modes.top || modes.bottom > setup.top) issues.push('overlapping home controls')
        for (const control of owner.querySelectorAll('button')) {
          const box = control.getBoundingClientRect()
          if (box.top < 0 || box.bottom > innerHeight) issues.push('home control outside screen')
        }
      }
      if (name.startsWith('lobby')) {
        const caption = document.querySelector('.grid-power')
        const selected = owner.querySelector('[data-entrant][aria-pressed="true"]')
        if (selected?.dataset.entrant !== '0' || !caption.textContent.includes('Pursuit'))
          issues.push('wrong car preview')
        const info = caption.getBoundingClientRect(),
          panel = owner.getBoundingClientRect()
        if (info.left < panel.right - 1 && info.bottom > panel.top + 1)
          issues.push('car preview overlaps controls')
        const shown = [...owner.querySelectorAll('.ping')].filter(p => p.checkVisibility())
        if (shown.length !== (name.startsWith('lobby-bots') ? 2 : 8) || shown[1].textContent !== '48 ms')
          issues.push('missing driver ping')
        for (const p of shown) {
          const row = p.parentNode.getBoundingClientRect(), box = p.getBoundingClientRect()
          if (box.right > row.right || box.left < row.left) issues.push('ping outside its row')
        }
        if (owner.scrollHeight > owner.clientHeight + 2) issues.push('driver list pushes panel off screen')
      }
      if (name === 'lobby' || name === 'lobby-bots') {
        const start = owner.querySelector('[data-act="start"]').getBoundingClientRect()
        const roster = owner.querySelector('.entrants ol').getBoundingClientRect()
        if (start.top < roster.bottom - 1 || start.bottom > innerHeight + 1)
          issues.push('start button obscures roster or extends off screen')
      }
      if (name.startsWith('results-') && !modal.open) {
        const box = selector => document.querySelector(selector).getBoundingClientRect()
        const overlaps = (a, b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
        const order = box('.classification')
        const stats = box('.recap')
        if (
          overlaps(box('.finish-action'), order) ||
          overlaps(stats, order) ||
          overlaps(box('#tools'), box('.results .back')) ||
          overlaps(box('.view-replay'), box('#tools')) ||
          overlaps(box('.view-replay'), box('.results .back')) ||
          overlaps(box('.view-replay'), order) ||
          overlaps(box('.view-replay'), box('.finish-banner'))
        )
          issues.push('overlapping finish controls')
        if (stats.right > innerWidth + 1 || box('.finish-action').bottom > innerHeight + 1)
          issues.push('finish details outside viewport')
        if (
          owner.querySelectorAll('.lap-times div').length !== lapsFor('nami', { oneLap: name === 'results-sprint' }) + 1 ||
          owner.querySelectorAll('.lap-times .quickest').length !== 1 ||
          owner.querySelectorAll('.race-stats div').length !== 6 ||
          owner.querySelectorAll('li').length !== 8
        )
          issues.push('incomplete results')
        const cells = Array.from(owner.querySelectorAll('.lap-times div'))
        for (const cell of cells) {
          const time = cell.querySelector('strong')
          if (time.scrollWidth > cell.clientWidth + 1)
            issues.push('split overflows ' + cell.textContent.trim())
        }
        const soloFinish = name === 'results-sprint' || name === 'results-clear'
        const next = owner.querySelector('[data-act=next-circuit]')
        if (soloFinish !== !!next || (next && !next.textContent.includes(TRACKS.spire.name)))
          issues.push('incorrect next circuit')
        if (soloFinish) {
          const again = box('[data-act=restart]')
          const forward = next.getBoundingClientRect()
          if (forward.bottom > innerHeight || forward.left + forward.width / 2 <= again.right)
            issues.push('overlapping rematch actions')
          for (const b of owner.querySelectorAll('.finish-choices button')) {
            const label = b.querySelector('span')
            const box = b.getBoundingClientRect()
            if (label.scrollWidth > label.clientWidth + 1 || label.clientWidth > b.clientWidth)
              issues.push('clipped ' + b.dataset.act)
            if (box.height < 43 || !b.contains(document.elementFromPoint(box.x + box.width / 2, box.y + 5)))
              issues.push('unreachable ' + b.dataset.act)
          }
        }
        if (name === 'results-sprint') {
          if (
            cells.some(cell => cell.querySelector('strong').textContent !== '1:01.59') ||
            !owner.querySelector('[data-act="restart"]')?.textContent.includes('Sprint again')
          )
            issues.push('sprint result missing sprint PB or rematch')
        }
        if (name === 'results-clear') {
          const title = owner.querySelector('.finish-banner h2')
          if (
            !title.textContent.includes('by 32.725 s') ||
            !owner.querySelector('.finish-banner strong').textContent.includes('Fastest lap')
          )
            issues.push('race margin or highlight missing')
          if (
            overlaps(box('.finish-banner h2'), box('.own-time')) ||
            box('.finish-banner h2').right > box('.finish-banner').right
          )
            issues.push('margin outside the banner')
        }
        if (name === 'results-relay') {
          const line = owner.querySelector('.finish-banner strong')
          if (
            !line.textContent.includes('AI relay') ||
            line.scrollWidth > line.clientWidth + 1 ||
            owner.querySelector('.lap-times').textContent.includes('New PB')
          )
            issues.push('unclear assisted result')
        }
        const badge = owner.querySelector('.place img')
        if (!badge?.src.endsWith(name === 'results-guest' ? '/awards/2.webp' : '/awards/1.webp'))
          issues.push('wrong podium trophy')
      }
      if (name === 'results-champion') {
        if (!modal.querySelector('.series-winner h2')?.textContent.includes('45 pts'))
          issues.push('incorrect winner')
        if (modal.scrollHeight > modal.clientHeight + 2) issues.push('standings exceed available height')
      }
      if (name === 'abilities') {
        const buttons = owner.querySelectorAll('.power-groups .ability')
        const detail = owner.querySelector('.power-detail')
        const menu = owner.querySelector('.power-groups')
        const footer = owner.querySelector('.power-foot')
        const active = document.activeElement
        if (buttons.length !== 12) issues.push('wrong power count')
        for (const button of buttons) {
          const key = button.dataset.power
          button.focus({ preventScroll: true })
          if (
            detail.dataset.id !== key ||
            !detail.querySelector('img').src.endsWith('/powers/' + key + '.webp')
          )
            issues.push(key + ' power preview stale')
          const bottom = footer.getBoundingClientRect().top
          if (menu.getBoundingClientRect().bottom > bottom + 1) issues.push('power roster overlaps footer')
          if (
            detail.getBoundingClientRect().bottom > bottom + 1 ||
            detail.scrollHeight - detail.clientHeight > 1 ||
            detail.scrollWidth - detail.clientWidth > 1
          )
            issues.push(key + ' power panel overflow')
          if (button.scrollWidth - button.clientWidth > 1) issues.push(key + ' name overflow')
        }
        active.focus({ preventScroll: true })
      }
      if (name === 'keyboard') {
        for (const button of owner.querySelectorAll('[data-bind]'))
          if (button.scrollWidth > button.clientWidth + 1) issues.push(button.id + ' keycap overflow')
      }
      if (name.startsWith('circuits')) {
        const best = owner.querySelector('[data-track=nami] .best')?.textContent || ''
        const stats = owner.querySelector('[data-track=nami] .circuit-stats').textContent
        if (!best.includes('3:55.92')) issues.push('missing full-race best')
        if (name === 'circuits-solo') {
          if (!best.includes('1 lap 1:01.59') || !best.includes('4 laps 3:55.92')) issues.push('race lengths mixed')
          if (!stats.includes('km per lap')) issues.push('missing single lap distance')
        } else if (!stats.includes('4 laps') || best.includes('1:01.59')) issues.push('incorrect room distance')
        if (innerWidth >= 1200 && innerHeight >= 720 && owner.scrollHeight > owner.clientHeight + 1)
          issues.push('circuits below the fold')
        const cards = owner.querySelectorAll('[data-track]')
        for (const card of cards)
          if (card.scrollWidth - card.clientWidth > 1) issues.push('circuit details overflow')
      }
      return issues
    }
    // Request faces before measuring. Fonts load only when first used.
    await Promise.all(
      Array.from(document.fonts)
        .filter(f => f.family.includes('Barlow'))
        .map(f => f.load())
    )
  })
  const views = await page.evaluate(() => window.menuViews)
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height })
    for (const name of views) {
      const issues = await page.evaluate(k => window.switchView(k), name)
      if (issues.length) errors.push([width, height, name, ...issues].join(' '))
      if ((process.env.CAPTURE_MENUS || '').split(',').includes(String(width)) || issues.length) {
        await page.evaluate(async () => await Promise.all([...document.images].map(img => img.decode())))
        await page.screenshot({ path: output + '/' + width + '-' + name + '.png' })
      }
    }
  }
  // Touch needs a preview tap. Controller and keyboard selection dispatch
  // immediately, even if a touch on another power preceded the press.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(async () => {
    await window.switchView('abilities')
    window.picks = []
    document.addEventListener('click', e => {
      const p = e.target.closest('[data-power]')
      if (p) window.picks.push(p.dataset.power)
    })
  })
  const gate = page.locator('.ability[data-power=swap]')
  const profile = page.locator('.power-detail')
  await gate.tap()
  assert.equal(await profile.getAttribute('data-id'), 'swap')
  assert.deepEqual(await page.evaluate(() => window.picks), [])
  await gate.tap()
  assert.deepEqual(await page.evaluate(() => window.picks), ['swap'])
  await page.locator('.ability[data-power=pack]').tap()
  await page.keyboard.press('ArrowDown')
  assert.equal(await profile.getAttribute('data-id'), 'relay')
  await page.keyboard.press('Enter')
  assert.deepEqual(await page.evaluate(() => window.picks), ['swap', 'relay'])
  await page.locator('.ability[data-power=aegis]').hover()
  assert.equal(await profile.getAttribute('data-id'), 'aegis')
  console.log(widths.length * views.length, 'layouts checked')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
