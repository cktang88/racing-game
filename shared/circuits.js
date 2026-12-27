const lido = [
  [0, 15, 0],
  [2, 14, -95],
  [39, 12, -167],
  [111, 10, -192],
  [187, 14, -158],
  [236, 20, -174],
  [314, 22, -225],
  [385, 17, -196],
  [406, 11, -125],
  [370, 8, -57],
  [391, 7, 11],
  [443, 9, 72],
  [428, 15, 137],
  [350, 19, 173],
  [274, 20, 136],
  [202, 17, 154],
  [144, 12, 217],
  [74, 9, 222],
  [12, 11, 163],
  [-2, 14, 86]
]

// Each strip is 8 m by 3.2 m. Mix late apexes with wider exit lines.
const PADS = [
  { s: 66, x: 4.8 },
  { s: 370, x: -4.4 },
  { s: 661, x: -5.8 },
  { s: 1068, x: 4.7 },
  { s: 1444, x: -5.1 }
]
// s is the lip of each ramp and the centre of each mud patch. Three ramps
// clear mud on the same line. The others leave room for a clean inside pass.
const RAMPS = [
  { s: 207, x: 3.8 },
  { s: 570, x: -4.6 },
  { s: 826, x: -1.2 },
  { s: 1238, x: 4.4 }
]
const MUD = [
  { s: 234, x: 3.8 },
  { s: 461, x: 4.5 },
  { s: 599, x: -4.8 },
  { s: 872, x: 4.6 },
  { s: 1265, x: 4.5 }
]

// Coordinates are x, elevation, z in metres. Route positions use distance
// along the main spline. Negative sides turn left into a split.
const caldera = [
  [0, 26, 0],
  [-3, 21, -116],
  [6, 13, -242],
  [65, 9, -306],
  [161, 10, -282],
  [232, 23, -212],
  [300, 34, -186],
  [390, 39, -223],
  [450, 33, -193],
  [456, 22, -110],
  [379, 16, -70],
  [270, 17, -65],
  [214, 19, -13],
  [246, 27, 48],
  [342, 38, 92],
  [351, 34, 167],
  [302, 21, 215],
  [186, 14, 196],
  [80, 21, 222],
  [9, 31, 171],
  [-8, 30, 91]
]
const nami = [
  [0, 11, 117],
  [-3, 15, 56],
  [0, 20, 0],
  [7, 22, -83],
  [72, 18, -158],
  [165, 13, -168],
  [205, 11, -125],
  [179, 10, -77],
  [118, 10, -69],
  [96, 9, -20],
  [50, 8, 0],
  [0, 7, 0],
  [-94, 6, -3],
  [-146, 9, 36],
  [-193, 12, 114],
  [-254, 15, 128],
  [-277, 16, 192],
  [-218, 19, 250],
  [-94, 15, 236],
  [-22, 11, 199]
]

function marker([s, x]) {
  return { s, x }
}

export const circuits = {
  lido: {
    id: 'lido',
    name: 'Costa Lido',
    scene: 'Riviera',
    style: 'Coastal sprint',
    soundtrack: 'Sunbreak',
    palette: ['#16d9f7', '#ff5126'],
    surface: 'mud',
    grip: 1,
    knots: lido,
    description: 'Surf the draft past terraced villas and cut across two sea bridges.',
    pads: PADS,
    ramps: RAMPS,
    dirt: MUD,
    cuts: [
      { name: 'Tideway', start: 304, end: 414, side: -1, offset: 11, rise: 1.2 },
      { name: 'Marina Cut', start: 1088, end: 1210, side: -1, offset: 13, rise: -2 }
    ]
  },
  caldera: {
    id: 'caldera',
    name: 'Caldera Run',
    scene: 'Badlands',
    style: 'High speed',
    soundtrack: 'Cinder',
    palette: ['#ffc348', '#ef5837'],
    surface: 'sand',
    grip: 1.07,
    knots: caldera,
    description: 'Launch off the mesa, thread the sandstone arches and dive through the mine.',
    pads: [
      [65, -4.8],
      [178, 1.5],
      [398, -4],
      [648, 4],
      [804, 0],
      [1138, 4.4],
      [1327, -4.4],
      [1612, 0],
      [1858, 5]
    ].map(marker),
    ramps: [
      [130, 4.5],
      [506, -3.8],
      [746, 3],
      [944, -3.6],
      [1284, 4],
      [1550, -4.1],
      [1806, 0.2]
    ].map(marker),
    dirt: [
      [158, 4.5],
      [370, -1],
      [534, -3.8],
      [772, 3],
      [972, -3.6],
      [1172, 0],
      [1310, 4],
      [1579, -4.1],
      [1848, -5]
    ].map(marker),
    cuts: [
      { name: 'Red Vein Mine', start: 242, end: 458, side: 1, offset: 18, rise: -4 },
      { name: 'Eagle Ridge', start: 1048, end: 1238, side: -1, offset: 10, rise: 5 }
    ]
  },
  nami: {
    id: 'nami',
    name: 'Nami Crossing',
    scene: 'Night port',
    style: 'Technical',
    soundtrack: 'Nightshift',
    palette: ['#ff53bd', '#31dcff'],
    surface: 'water',
    grip: 0.88,
    knots: nami,
    description: 'Slide under the flyover and take the inside alleys on a rain-slick figure eight.',
    pads: [
      [80, 0],
      [278, -5],
      [371, -5.5],
      [637, 3],
      [822, -4],
      [1016, 2],
      [1180, 5],
      [1410, -3]
    ].map(marker),
    ramps: [
      [177, -3.8],
      [550, 3.6],
      [894, 0],
      [1316, 4.5]
    ].map(marker),
    dirt: [
      [202, -3.8],
      [310, 2],
      [491, 4],
      [577, 3.6],
      [692, -4],
      [912, 0],
      [1058, 3.6],
      [1342, 4.5]
    ].map(marker),
    cuts: [
      { name: 'Container Row', start: 326, end: 474, side: 1, offset: 12, rise: -2.2 },
      { name: 'Skyway', start: 1088, end: 1226, side: -1, offset: 10, rise: 7.5 }
    ]
  }
}
