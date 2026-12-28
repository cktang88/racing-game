// Use production controls, dialog rendering, race worker and local server.
// Only skip the GPU scene so input tests also run on headless CI.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { connectRaces } from '../server/rooms.js'

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'keyboard-test',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/client/graphics.js')) return 'export async function graphics(){return null}'
        if (id.endsWith('/client/world.js'))
          return `export function createWorld() {
        return { customize(){}, select(){}, rotate(){}, setup(){}, configure(){}, event(){}, shake(){},
          impact(){},fullView(){},inspect(){},zoom(){},rewind(){},stale(){return false}, drawComplete(){return true}, render(){return true} }
      }`
      },
      transform(src, id) {
        if (id.endsWith('/client/main.js'))
          return src + '\nwindow.drive = {input,settings,get solo(){return solo}}'
      }
    }
  ]
})
const packets = []
connectRaces(server.httpServer, {
  onSocket(ws) {
    ws.on('message', data => {
      const msg = JSON.parse(data)
      if (msg.type === 'input') packets.push(msg)
    })
  }
})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  const act = name => p.locator(`[data-act="${name}"]:visible`).first().click()
  const key = name => p.locator('#key-' + name)
  const input = () => p.evaluate(() => drive.input())
  const pressed = name => key(name).getAttribute('aria-pressed')
  const bind = async (name, code) => {
    await key(name).click()
    await p.keyboard.press(code)
  }
  const field = name => p.locator(`[data-part="${name}"]`).textContent()
  const current = () => p.evaluate(() => drive.settings.keyboard)
  const ready = () => p.waitForFunction(() => window.drive && document.getElementById('loading').hidden)
  const kb = p.keyboard
  await p.addInitScript(() => {
    localStorage.setItem('mute', 'yes')
    Object.defineProperty(navigator, 'keyboard', {
      value: {
        getLayoutMap: async () =>
          new Map([
            ['KeyA', 'q'],
            ['KeyW', 'z'],
            ['KeyQ', 'a'],
            ['Digit1', '&']
          ])
      }
    })
  })
  await p.goto(server.resolvedUrls.local[0])
  await ready()
  await act('settings')
  await act('keyboard')
  const defaults = await current()
  assert.equal(await key('gas').locator('kbd').textContent(), 'Z')
  await kb.press('Enter')
  for (const code of ['Enter', 'NumpadEnter', 'ArrowUp', 'ArrowLeft', 'F4', 'Backspace']) {
    await kb.press(code)
    assert.equal(await pressed('left'), 'true')
  }
  await kb.press('Escape')
  assert.equal(await pressed('left'), 'false')
  await key('left').click()
  await kb.press('Shift+Tab')
  assert.equal(await pressed('left'), 'false')
  await bind('left', 'Control+KeyF')
  assert.deepEqual(await current(), defaults)
  await key('left').click()
  await kb.down('KeyD')
  await kb.down('KeyD')
  await kb.up('KeyD')
  assert.match(await p.locator('#key-feedback').textContent(), /again to swap/)
  assert.deepEqual(await current(), defaults)
  await kb.press('KeyD')
  assert.deepEqual(await current(), { ...defaults, left: 'KeyD', right: 'KeyA' })
  await bind('drift', 'ShiftRight')
  await kb.press('ShiftLeft')
  assert.equal((await current()).boost, 'Space')
  await bind('drift', 'Space')
  await kb.press('Space')
  assert.equal((await current()).boost, 'Shift')
  assert.equal(await pressed('drift'), 'false')
  await bind('gas', 'KeyI')
  await bind('use', 'Digit1')
  await bind('swap', 'KeyV')
  await bind('brake', 'Numpad2')
  const profile = await current()
  assert.equal(profile.brake, 'Numpad2')
  await p.locator('#modal [data-act=settings]').click()
  assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'keyboard')
  await kb.press('Escape')
  await p.reload()
  await ready()
  assert.deepEqual(await current(), profile)
  await act('help')
  assert.equal(await p.locator('[data-legend=use]').textContent(), '&')
  assert.match(await p.locator('.book').textContent(), /Hold I/)
  await kb.press('Escape')
  await act('abilities')
  await p.locator('[data-power=swap]').focus()
  assert.match(await p.locator('.talent-text p').textContent(), /Press V,/)
  await kb.press('Enter')
  await act('garage')
  await kb.press('KeyI')
  assert.equal(await p.evaluate(() => document.body.dataset.inspection), 'full')
  await kb.press('KeyI')
  await act('home')
  await act('solo')
  await kb.down('KeyI')
  await p.locator('[data-act=sprint]').focus()
  await kb.press('Enter')
  await p.waitForFunction(() => drive.solo?.ticks > -179)
  assert.equal((await input()).gas, true)
  assert.equal(await field('itemKey'), '&')
  assert.equal(await field('status'), 'Space to drift')
  await kb.up('KeyI')
  await p.waitForFunction(
    () => document.querySelector('[data-part=status]').textContent === 'Hold I for speed'
  )
  await kb.down('KeyW')
  assert.equal((await input()).gas, false)
  await kb.up('KeyW')
  await kb.down('ArrowUp')
  await kb.down('KeyD')
  assert.deepEqual(await input(), { gas: true, steer: -1, brake: false, drift: false, boost: false })
  await kb.up('ArrowUp')
  await kb.up('KeyD')
  await kb.down('ShiftLeft')
  await kb.down('ShiftRight')
  await kb.up('ShiftLeft')
  assert.equal((await input()).boost, true)
  await kb.up('ShiftRight')
  assert.equal((await input()).boost, false)
  await kb.press('Escape')
  await act('settings')
  await p.locator('[data-setting=pairDrift][value=tap]').click()
  await act('keyboard')
  await key('boost').click()
  await kb.down('KeyB')
  await kb.press('Escape')
  await kb.down('KeyB')
  assert.equal((await input()).boost, false)
  await kb.up('KeyB')
  await kb.press('KeyB')
  assert.equal((await input()).boost, true)
  assert.equal((await input()).drift, true)
  await kb.down('Numpad2')
  assert.equal((await input()).boost, false)
  await kb.up('Numpad2')
  assert.equal((await input()).boost, true)
  await kb.press('KeyB')
  assert.equal((await input()).boost, false)
  await kb.press('Escape')
  await act('leave')
  await act('multi')
  await act('create')
  await p.waitForSelector('[data-act=start]')
  await kb.down('KeyI')
  await act('start')
  await p.waitForSelector('#hud')
  await kb.up('KeyI')
  await kb.down('Digit1')
  await kb.down('Enter')
  await kb.down('NumpadEnter')
  await kb.up('Digit1')
  await kb.up('NumpadEnter')
  await kb.up('Enter')
  await kb.down('KeyV')
  await kb.down('KeyV')
  await kb.up('KeyV')
  await kb.down('KeyA')
  await kb.press('KeyB')
  await p.waitForFunction(
    () => document.querySelector('[data-part=boostAction]').textContent === 'Boost held'
  )
  await p.waitForFunction(() => document.querySelector('[data-part=count]').textContent === '2')
  assert.equal(packets[0].gas, true)
  assert.equal(packets.filter(p => p.use).length, 1)
  assert.equal(packets.filter(p => p.swap).length, 1)
  assert.ok(packets.some(p => p.steer === 1 && p.boost && p.drift))
  await kb.up('KeyA')
  await kb.press('Escape')
  await act('settings')
  await act('keyboard')
  await key('reset').click()
  assert.deepEqual(await current(), defaults)
  assert.equal(await p.evaluate(() => drive.settings.tapBoost), true)
  assert.deepEqual(errors, [])
  console.log('Race keys passed in menus, solo and multiplayer')
} finally {
  await browser?.close()
  await server.close()
}
