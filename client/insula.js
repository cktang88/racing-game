// Shop, upper wall, ground floor, dado and shutters. Lime render, ochres,
// carbon black and iron reds recur across blocks. Leave the loading court
// and the potter's upper storey in exposed stone.
const trades = [
  ['fuller', 0xfff5db, 0xe4dcc0, 0x6b8073, 0x425953],
  ['granary', 0xffd39d, 0xffdba6, 0x9b4228, 0x8e482a],
  ['tavern', 0xffc07a, 0xffe4b5, 0xb23926, 0x633a25],
  ['house', 0xffeed4, 0xecaf67, 0x883528, 0x914638],
  ['potter', 0xf5ad7c, 0xffe3bb, 0xde8d4f, 0x5e3c2a],
  ['baker', 0xffdd9e, 0xffefd7, 0xc56935, 0x845133],
  ['merchant', 0xd9835b, 0xf7dbad, 0x633829, 0x4d584d]
]

// Give successive lots different trades without advancing the shared plot
// generator. A building's +x end faces oncoming traffic on the right bank.
export function insulaPlot(block, lot, side, s) {
  const index = (Math.floor(block / 28) + (side > 0 ? 2 : 0) + lot * 3) % trades.length
  const [trade, wall, shop, dado, wood] = trades[index]
  const finish = trade === 'granary' || trade === 'potter' ? 'masonry' : 'painted'
  return { trade, wall, shop, dado, wood, finish, side, seed: 1 + Math.floor(s * 1237) }
}
