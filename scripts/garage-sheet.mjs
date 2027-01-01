// Assemble real camera exports at a common scale. Keep the order stable
// between the garage and the chase camera so colour breaks are easy to compare.
import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { models, options } from '../client/builds.js'
import { albumCars, photoParts } from './garage-photos.mjs'

const view = process.argv[2] ?? 'garage'
assert.ok(['garage', 'chase'].includes(view), 'Choose garage or chase')
const chase = view === 'chase'
const folder = chase ? 'artifacts/gpu' : 'artifacts/garage-album'
const target = folder + (chase ? '/chase.png' : '/lineup.png')
const lineup = [
  'wagon',
  'cup24',
  'rosa',
  'papaya',
  'touring',
  'carbon',
  'attack',
  'sunburst',
  'aurora',
  'cobalt',
  'verde',
  'rally',
  'wind',
  'gold',
  'hill',
  'twin',
  'works',
  'electric',
  'team'
]
const all = ['offset', 'track', 'sprint', 'sport', ...lineup, 'fuji', 'stint', 'groupa', 'strip', 'oval']
assert.deepEqual(
  all.map(id => photoParts(albumCars[id]).livery).sort(),
  Object.keys(options.livery)
    .filter(k => k !== 'stock')
    .sort()
)
const ids = chase ? all : lineup
async function font(weight, style) {
  const family = 'barlow-condensed'
  const url = `node_modules/@fontsource/${family}/files/${family}-latin-${weight}-${style}.woff2`
  const src = await readFile(url, 'base64')
  return `@font-face{font-family:Barlow;font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${src}) format("woff2")}`
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu']
})
try {
  const page = await browser.newPage({ viewport: { width: 2040, height: 1250 } })
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    ${await font(900, 'italic')}
    ${await font(700, 'normal')}
    *{box-sizing:border-box}
    body{margin:0;padding:22px;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;background:#080e18;color:#f6f7fa;font-family:Barlow;text-transform:uppercase}
    header,article{overflow:hidden;position:relative;background:#111e2b}
    canvas{display:block}
    header,article div{display:flex;justify-content:space-between;align-items:center}
    article div{height:61px;padding:0 19px;background:linear-gradient(102deg,#192a40,#111d2c)}
    strong,b,h1{font-style:italic;font-weight:900;line-height:1}
    strong{font-size:35px}
    strong:before{content:"";display:inline-block;width:6px;height:23px;margin-right:11px;background:#fa551e;transform:skew(-20deg)}
    small{font-weight:700;letter-spacing:1px;font-size:23px;color:#adbfcb}
    header{padding:0 33px;border-top:7px solid #ff5421;background:linear-gradient(130deg,#182941 7%,#101d30 80%)}
    header:after{position:absolute;right:-54px;top:-8px;content:"";width:160px;height:380px;transform:skew(-25deg);background:repeating-linear-gradient(90deg,#ffffff06,#ffffff06 10px,transparent 10px,transparent 17px)}
    header b{font-size:46px;letter-spacing:-1px}
    b span{color:#ff5421}
    h1{font-size:95px;line-height:.92;letter-spacing:-.045em;margin:22px 0 24px}
    header small{color:#9de9f0;letter-spacing:2px;font-size:24px}
    .garage{flex-direction:column;justify-content:center;align-items:start}
    .chase{grid-column:1/-1;height:112px}
    .chase h1{font-size:50px;letter-spacing:-1px;margin:0}
    .chase b{font-size:62px}
    .chase small{font-size:28px}
    .chase:after{right:450px}
  </style>
  <header class="${view}"><b>Turbo<span>lido</span></b>
  <h1>${ids.length} racing${chase ? ' liveries &nbsp; / &nbsp; Chase camera' : '<br>liveries'}</h1>
  <small>${chase ? 'Costa Lido &nbsp; · &nbsp; Lap 1' : 'Garage &nbsp; / &nbsp; Livery &nbsp; / &nbsp; Match'}</small></header>`)
  for (const id of ids) {
    const { model, livery, chassis } = photoParts(albumCars[id])
    const path = folder + '/' + (chase ? 'lido-' : '') + id + '.png'
    const image = await readFile(path, 'base64')
    const name = models[model] + (chassis === 'hover' ? ' Hover' : '')
    await page.evaluate(
      async ({ image, name, label, chase }) => {
        const photo = new Image()
        photo.src = 'data:image/png;base64,' + image
        await photo.decode()
        const cell = document.createElement('article')
        cell.innerHTML = '<canvas></canvas><div><strong></strong><small></small></div>'
        cell.querySelector('strong').textContent = label
        cell.querySelector('small').textContent = name
        const canvas = cell.querySelector('canvas')
        canvas.width = 490
        canvas.height = chase ? 330 : Math.round((490 * photo.height) / photo.width)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        if (chase) {
          if (photo.width !== 1280 || photo.height !== 720) throw Error('Expected a 720p chase capture')
          ctx.drawImage(photo, 282, 304, 588, 396, 0, 0, canvas.width, canvas.height)
        } else ctx.drawImage(photo, 0, 0, canvas.width, canvas.height)
        document.body.append(cell)
      },
      { image, name, label: options.livery[livery], chase }
    )
  }
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: target, fullPage: true })
  console.log(target)
} finally {
  await browser.close()
}
