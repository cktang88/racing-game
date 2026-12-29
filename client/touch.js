// Physical ids, rather than one global :active state, let two fingers use
// different controls or share one button without lifting each other off it.
export function touchButtons(root, boost, press) {
  const controls = {
    left: 'Steer left',
    right: 'Steer right',
    brake: 'Brake',
    drift: 'Drift',
    use: 'Item',
    boost,
    gas: 'Gas'
  }
  const held = new Map()
  const arrows = {}
  function unlight(button) {
    for (const other of held.values()) if (other.current === button) return
    button.removeAttribute('data-pressed')
  }
  function slide({ pointerId: id, clientX: x, clientY: y }) {
    const hold = held.get(id)
    if (!hold) return
    const previous = hold.current
    const next = previous === arrows.left ? arrows.right : arrows.left
    // A small dead band at the seam prevents chatter. Capture stays on
    // the original button so a thumb that drifts away can't fire a pedal.
    const r = next.getBoundingClientRect()
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return
    if ((next === arrows.left ? r.right - x : x - r.left) < r.width * 0.1) return
    hold.current = next
    unlight(previous)
    next.setAttribute('data-pressed', '')
    // Replace this pointer's command in one update. No neutral packet.
    press(next.className, true, id)
  }
  function release({ pointerId: id, type }) {
    const button = held.get(id)?.current
    if (!button) return
    held.delete(id)
    unlight(button)
    press(button.className, false, id, type !== 'pointerup')
  }
  for (const [key, label] of Object.entries(controls)) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = key
    b.textContent = label
    if (key === 'left' || key === 'right') {
      arrows[key] = b
      b.setAttribute('aria-label', label)
      b.onpointermove = slide
    }
    b.onpointerdown = e => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      held.set(e.pointerId, { owner: b, current: b })
      b.setAttribute('data-pressed', '')
      press(key, true, e.pointerId)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release
    root.append(b)
  }
  // The input owner clears its key map and sends a single neutral state
  // on blur or pause. Drop the visual state and ignore late pointerup.
  return () => {
    for (const [id, { owner, current }] of held) {
      current.removeAttribute('data-pressed')
      if (owner.hasPointerCapture(id)) owner.releasePointerCapture(id)
    }
    held.clear()
  }
}
