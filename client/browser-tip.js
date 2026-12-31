// Chrome for iPhone and iPad normally draws with Safari's own engine, so
// switching there would gain nothing. An iPad reports itself as a Mac with touch.
export function desktopSafari({ userAgent = '', vendor = '', maxTouchPoints = 0 } = {}) {
  return (
    /^Apple/.test(vendor) &&
    /Macintosh/.test(userAgent) &&
    /Version\/[\d.]+.* Safari\//.test(userAgent) &&
    maxTouchPoints < 2
  )
}

const key = 'turbolido.browser-tip'

export function browserTip(browser = navigator, storage = () => localStorage) {
  if (!desktopSafari(browser)) return
  try {
    if (storage().getItem(key)) return
  } catch {
    // Private windows can refuse storage. Show the tip for this visit.
  }
  const tip = document.createElement('aside')
  tip.id = 'browser-tip'
  tip.setAttribute('aria-label', 'Browser tip')
  tip.innerHTML =
    '<p><b>Playing in Safari?</b> For the smoothest racing, open Turbolido in Chrome.</p><button type="button">Got it</button>'
  tip.querySelector('button').onclick = () => {
    tip.remove()
    try {
      storage().setItem(key, '1')
    } catch {
      // It returns on the next visit.
    }
  }
  // Beside the menu rather than over it, so the first click can still race.
  document.getElementById('menu').after(tip)
  return tip
}
