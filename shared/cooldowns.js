// Cooldown flags are one integer per list on the wire and in replay frames.
// JS bit shifts wrap at 32. A Number can store up to 53 unique flags exactly.
const flags = Array.from({ length: 53 }, (_, id) => 2 ** id)

export function cooldownMask(list) {
  let mask = 0
  for (const p of list) if (p.cooldown) mask += flags[p.id]
  return mask
}

export function inCooldown(mask, id) {
  return (mask / flags[id]) & 1
}

export function restoreCooldowns(list, mask) {
  for (const p of list) p.cooldown = inCooldown(mask, p.id)
}
