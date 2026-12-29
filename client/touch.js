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
  const buttons = {}
  function unlight(button) {
    for (const other of held.values()) if (other.current === button || other.extra === button) return
    button.removeAttribute('data-pressed')
  }
  function slide({ pointerId: id, clientX: x, clientY: y }) {
    const hold = held.get(id)
    if (!hold) return
    const previous = hold.current
    const next = previous === buttons.left ? buttons.right : buttons.left
    // A small dead band at the seam prevents chatter. Capture stays on
    // the original button so a thumb that drifts away can't fire a pedal.
    const r = next.getBoundingClientRect()
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return
    if ((next === buttons.left ? r.right - x : x - r.left) < r.width * 0.1) return
    hold.current = next
    unlight(previous)
    next.setAttribute('data-pressed', '')
    // Replace this pointer's command in one update. No neutral packet.
    press(next.className, true, id)
  }
  // Keep gas bound to the original thumb. The second command has its own
  // key in the input map, so moving back to gas only drops that command.
  // No need for a third finger to hold throttle through a drift.
  function slideGas({ pointerId: id, clientX: x, clientY: y }) {
    const hold = held.get(id)
    if (!hold) return
    const next = root.ownerDocument.elementFromPoint(x, y)?.closest('button')
    if (next !== buttons.gas && next !== buttons.drift && next !== buttons.boost) return
    const extra = next === buttons.gas ? null : next
    if (hold.extra === extra) return
    const r = next.getBoundingClientRect()
    const edge = Math.min(r.width, r.height) * 0.12
    if (x < r.left + edge || x > r.right - edge || y < r.top + edge || y > r.bottom - edge) return
    const previous = hold.extra
    hold.extra = extra
    if (previous) {
      unlight(previous)
      press(previous.className, false, hold)
    }
    if (extra) {
      extra.setAttribute('data-pressed', '')
      press(extra.className, true, hold)
    }
  }
  function release({ pointerId: id, type }) {
    const hold = held.get(id)
    if (!hold) return
    const { current: button, extra } = hold
    held.delete(id)
    if (extra) {
      unlight(extra)
      press(extra.className, false, hold, type !== 'pointerup')
    }
    unlight(button)
    press(button.className, false, id, type !== 'pointerup')
  }
  for (const [key, label] of Object.entries(controls)) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = key
    b.textContent = label
    buttons[key] = b
    if (key === 'gas') b.onpointermove = slideGas
    if (key === 'left' || key === 'right') {
      b.setAttribute('aria-label', label)
      b.onpointermove = slide
    }
    b.onpointerdown = e => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      held.set(e.pointerId, { owner: b, current: b, extra: null })
      b.setAttribute('data-pressed', '')
      press(key, true, e.pointerId)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release
    root.append(b)
  }
  // The input owner clears its key map and sends a single neutral state
  // on blur or pause. Drop the visual state and ignore late pointerup.
  return () => {
    for (const [id, { owner, current, extra }] of held) {
      current.removeAttribute('data-pressed')
      extra?.removeAttribute('data-pressed')
      if (owner.hasPointerCapture(id)) owner.releasePointerCapture(id)
    }
    held.clear()
  }
}
