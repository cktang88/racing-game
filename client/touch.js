// Physical ids, rather than one global :active state, let two fingers use
// different controls or share one button without lifting each other off it.
export function touchButtons(root, boost, press) {
  const controls = {
    left: 'Steer left',
    right: 'Steer right',
    brake: 'Brake',
    drift: 'Drift',
    use: 'Item',
    boost
  }
  const held = new Map()
  function release({ pointerId: id, type }) {
    const button = held.get(id)
    if (!button) return
    held.delete(id)
    if (![...held.values()].includes(button)) button.removeAttribute('data-pressed')
    press(button.className, false, id, type !== 'pointerup')
  }
  for (const [key, label] of Object.entries(controls)) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = key
    b.textContent = label
    if (key === 'left' || key === 'right') b.setAttribute('aria-label', label)
    b.onpointerdown = e => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      held.set(e.pointerId, b)
      b.setAttribute('data-pressed', '')
      press(key, true, e.pointerId)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release
    root.append(b)
  }
  // The input owner clears its key map and sends a single neutral state
  // on blur or pause. Drop the visual state and ignore late pointerup.
  return () => {
    for (const [id, button] of held) {
      button.removeAttribute('data-pressed')
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id)
    }
    held.clear()
  }
}
