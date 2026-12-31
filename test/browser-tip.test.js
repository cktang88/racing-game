import test from 'node:test'
import assert from 'node:assert/strict'
import { desktopSafari } from '../client/browser-tip.js'

const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) '
const apple = 'Apple Computer, Inc.'

test('only Safari on a Mac is asked to try Chrome', () => {
  const safari = { userAgent: mac + 'Version/27.2 Safari/605.1.15', vendor: apple, maxTouchPoints: 0 }
  assert.ok(desktopSafari(safari))
  assert.ok(!desktopSafari({ ...safari, maxTouchPoints: 5 }), 'iPad')
  assert.ok(
    !desktopSafari({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      vendor: apple,
      maxTouchPoints: 5
    })
  )
  assert.ok(!desktopSafari({ userAgent: mac + 'Chrome/150.0.0.0 Safari/537.36', vendor: 'Google Inc.' }))
  assert.ok(!desktopSafari({ userAgent: mac + 'Gecko/20100101 Firefox/150.0', vendor: '' }))
  assert.ok(!desktopSafari())
})
