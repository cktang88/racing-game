// Workers cannot decode SVG using createImageBitmap. Rasterize the workshop
// sign at twice the mark's intrinsic size, with transparent edges.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const source = (await readFile('public/turbolido.svg')).toString('base64')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  const mark = await page.evaluate(async source => {
    const logo = new Image(1132, 172)
    logo.src = 'data:image/svg+xml;base64,' + source
    await logo.decode()
    const surface = document.createElement('canvas')
    surface.width = logo.width
    surface.height = logo.height
    surface.getContext('2d').drawImage(logo, 0, 0, surface.width, surface.height)
    return surface.toDataURL().split(',')[1]
  }, source)
  await writeFile('public/garage/lettering.png', Buffer.from(mark, 'base64'))
} finally {
  await browser.close()
}
