import { ITEMS, THREAT_WINDOW, rearThreatTime } from '../shared/items.js'
import { GATE, incomingGate } from '../shared/shiftgate.js'
import { trackFor } from '../shared/track.js'

export function closestThreat(race, me, current) {
  if (!race.projectiles.length) return null
  const track = trackFor(race.track)
  let first = Infinity,
    shot = null
  for (const p of race.projectiles) {
    const eta = rearThreatTime(p, me, race.cars, track)
    // A point-blank launch gets an impact cue. Avoid flashing a new alert
    // for a few frames when the driver has no opportunity to act.
    if (p.id !== current && eta < 0.15) continue
    if (eta < first) {
      shot = p
      first = eta
    }
  }
  return shot && { shot, eta: first }
}

// The first approaching dart gets a single cue. A volley can contain three
// different IDs, so only one sound is admitted during a short burst.
export function threatCue() {
  const heard = new Set()
  let next = 0
  return {
    update(id, now) {
      if (heard.has(id)) return false
      heard.add(id)
      if (now < next) return false
      next = now + 900
      return true
    },
    reset() {
      next = 0
      heard.clear()
    }
  }
}

export function createThreat(root) {
  const hud = root.querySelector('.race-hud')
  const panel = document.createElement('div')
  panel.className = 'rh-threat'
  panel.setAttribute('role', 'status')
  panel.innerHTML = '<i></i><span></span><i></i><b></b>'
  const text = panel.querySelector('span')
  const meter = panel.querySelector('b')
  const cue = threatCue()
  let current
  panel.hidden = true
  hud.append(panel)
  function show(active) {
    if (active === !panel.hidden) return
    panel.hidden = !active
    hud.classList.toggle('rh-targeted', active)
  }
  function update(race, me, now, blocked = false) {
    const threat = !blocked && closestThreat(race, me, current)
    const lock = !blocked && !me.finish && incomingGate(race, me)
    current = threat?.shot?.id
    show(!!threat || !!lock)
    if (lock && (!threat || threat.eta >= lock.powerTimer)) {
      const label =
        me.item === 'shield' ? 'Swap · Shield' : me.item === 'hop' ? 'Swap · Jump' : 'Swap · Dodge'
      if (text.textContent !== label) text.textContent = label
      panel.classList.add('rh-gate-threat')
      panel.classList.toggle('rh-imminent', lock.powerTimer < 0.36)
      meter.style.transform = 'scaleX(' + Math.min(1, lock.powerTimer / GATE.cast) + ')'
      return false
    }
    panel.classList.remove('rh-gate-threat')
    if (!threat) return false
    const { shot, eta } = threat
    const label = ITEMS[shot.type].name + ' behind'
    if (text.textContent !== label) text.textContent = label
    panel.classList.toggle('rh-imminent', eta < 0.48)
    meter.style.transform = 'scaleX(' + eta / THREAT_WINDOW + ')'
    return cue.update(shot.id, now)
  }
  return {
    update,
    reset() {
      current = undefined
      cue.reset()
      show(false)
    }
  }
}
