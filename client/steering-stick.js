// Only the horizontal axis steers. A diagonal drag can still reach full lock.
// Use the same steering curve as a physical controller, with a small zone
// around the centre so the driver can rest a thumb without drifting.
export function stickAxis(x, dead = 0.16) {
  const t = Math.max(0, Math.min(1, (Math.abs(x) - dead) / (1 - dead)))
  return (Math.sign(x) * Math.round(t * (0.78 + 0.22 * t) * 64)) / 64 || 0
}

export function steeringStick(root, change) {
  const stick = document.createElement('button')
  stick.type = 'button'
  stick.className = 'stick'
  stick.setAttribute('aria-label', 'Steering joystick')
  stick.innerHTML = '<span class="stick-ring"></span><span class="stick-cap"></span>'
  root.append(stick)
  let owner,
    center,
    travel,
    value = 0

  function set(x) {
    const axis = Math.min(1, Math.max(-1, (x - center) / travel))
    stick.style.setProperty('--throw', axis)
    const next = stickAxis(axis, 0.12)
    if (value === next) return
    value = next
    change(next)
  }
  stick.onpointerdown = e => {
    e.preventDefault()
    if (owner != null) return
    const box = stick.getBoundingClientRect()
    center = box.left + box.width / 2
    travel = box.width * 0.34
    owner = e.pointerId
    stick.setPointerCapture(owner)
    stick.setAttribute('data-pressed', '')
    set(e.clientX)
  }
  stick.onpointermove = e => {
    if (owner === e.pointerId) set(e.clientX)
  }
  function reset() {
    if (owner == null) return
    const id = owner
    owner = null
    stick.removeAttribute('data-pressed')
    set(center)
    if (stick.hasPointerCapture(id)) stick.releasePointerCapture(id)
  }
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      e => {
        if (owner === e.pointerId) reset()
      }
  // Rotation changes both the absolute centre and the distance to the rim.
  window.addEventListener('resize', reset)
  return reset
}
