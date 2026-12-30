import { modestDevice } from './frame-budget.js'

// Nameplates stay at native resolution. A renderer only needs the
// instrument bounds, the visible tag positions and the viewport size.
export function viewport() {
  return {
    width: innerWidth,
    height: innerHeight,
    ratio: devicePixelRatio,
    limited: modestDevice(navigator),
    handheld: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600
  }
}
export function raceDisplay(changed) {
  const tagLayer = document.getElementById('tags')
  // Read HUD bounds only when the instruments resize. Reserve the full
  // extent of a notice through its pulse, even in short landscape views.
  const instruments = []
  const panels = document.querySelectorAll('.rh-gap,.rh-notice > span,.rh-count,.rh-item,.rh-threat,#pending')
  if (panels.length) {
    const observer = new ResizeObserver(() => {
      instruments.length = 0
      for (const panel of panels) {
        const { left, top, right, bottom, width, height } = panel.getBoundingClientRect()
        if (!width || !height || getComputedStyle(panel).visibility === 'hidden') continue
        if (panel.classList.contains('rh-gap')) {
          instruments.push({ x: right / 2, y: bottom / 2, w: right / 2, h: bottom / 2 })
        } else {
          const pad = panel.classList.contains('rh-item') ? 14 : 0
          instruments.push({
            x: left + width / 2,
            y: top + height / 2,
            w: Math.max(width, panel.offsetWidth) / 2 + pad,
            h: Math.max(height, panel.offsetHeight) / 2 + pad
          })
        }
      }
      changed?.(instruments)
    })
    panels.forEach(panel => observer.observe(panel))
    observer.observe(tagLayer)
  }

  let labels = []
  const size = viewport()
  return {
    size,
    get showNames() {
      return !tagLayer.hidden
    },
    instruments,
    onResize(listener) {
      window.addEventListener('resize', () => {
        Object.assign(size, viewport())
        listener(size)
      })
    },
    grid(cars) {
      labels = cars.map(c => {
        const label = document.createElement('span')
        label.textContent = c.name
        label.style.setProperty('--paint', c.color)
        label.hidden = true
        return label
      })
      tagLayer.replaceChildren(...labels)
    },
    place(positions) {
      for (let i = 0; i < labels.length; i++) {
        const el = labels[i],
          p = positions[i]
        if (el.hidden !== !p?.visible) el.hidden = !p?.visible
        if (!p?.visible) continue
        if (p.gap) {
          if (el.dataset.gap !== p.gap) el.dataset.gap = p.gap
        } else if (el.hasAttribute('data-gap')) delete el.dataset.gap
        el.style.maxWidth = p.width + 'px'
        el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) translateX(-50%)'
        el.style.opacity = p.opacity
      }
    }
  }
}
