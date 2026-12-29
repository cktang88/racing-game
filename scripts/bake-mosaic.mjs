// Reserve the three rectangular decal slots in the road atlas for inlaid
// tesserae. The narrow painted shoulder slots stay transparent in Rome.
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 768
    const ctx = canvas.getContext('2d')
    let seed = 178
    const rand = () => (seed = Math.imul(seed,16807) >>> 0) / 4294967296
    for (let k = 0; k < 3; k++) {
      ctx.save()
      ctx.translate(768, 128 + k * 256)
      for (let x = -41; x <= 41; x++) for (let y = -18; y <= 18; y++) {
        const r = Math.hypot(x,y)
        let shade
        if (Math.abs(y) >= 15 && Math.abs(x) < 40) {
          shade = Math.abs(y) === 18 ? 1 : Math.abs(y) === 15 ? 0 : (x + 42) % 5 < 3 ? 2 : 3
        } else if (r < 14) {
          const a = Math.atan2(y,x)
          shade = r > 12 ? 1 : r > 11 ? 3 : r < 3 ? 2 : Math.cos(a*(k+4)*2) > (r-6)/6 ? 0 : 3
        } else if (Math.abs(x) > 17 && Math.abs(x) < 39 && Math.abs(y) <= 10) {
          const d = Math.abs(Math.abs(x)-28)+Math.abs(y)
          shade = d <= 10 ? d < 4 ? 2 : d < 8 ? 0 : 1 : -1
        }
        if (!(shade >= 0) || rand() < 0.044) continue
        ctx.fillStyle = ['#f1d89a','#ce612a','#ffbe4c','#281c26'][shade]
        ctx.globalAlpha = 0.55 + rand()*0.45
        ctx.fillRect(x*6-2,y*6-2,5.3,5.3)
      }
      ctx.restore()
    }
    return canvas.toDataURL('image/webp',0.8).split(',')[1]
  })
  await writeFile('public/road/delta-paint.webp',Buffer.from(data,'base64'))
} finally {
  await browser.close()
}
