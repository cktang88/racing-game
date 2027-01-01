// Suggested body, accent and wheel paint for each catalogue photograph.
// Fitting a wrap alone keeps the driver's own colours. Matching all three
// channels is an explicit edit and takes a single Undo to revert.
const paint = (color, accent, rims) => ({ color, accent, rims })
export const palettes = {
  stock: paint('#ff5a14', '#101620', '#e2bf80'),
  stripes: paint('#b3b8bc', '#ff2216', '#42464b'),
  wave: paint('#a8c5d5', '#d5ff01', '#b57c50'),
  blossom: paint('#f1f3f5', '#f01f26', '#343941'),
  tag: paint('#292c33', '#f52817', '#747a83'),
  groupa: paint('#1a2542', '#eb2733', '#ffffff'),
  endurance: paint('#232a33', '#e0ff19', '#252933'),
  slalom: paint('#e7e8e9', '#0089ec', '#202328'),
  tide: paint('#d9dce1', '#00bcd2', '#373e47'),
  shark: paint('#a4acb3', '#ff2916', '#262b35'),
  apex: paint('#1141aa', '#ff731c', '#f2f3ed'),
  pop: paint('#e82639', '#f5f4f2', '#1d1d24'),
  circuit: paint('#9da9b3', '#05def3', '#1a212a'),
  stars: paint('#151724', '#e9a30c', '#b7874c'),
  flame: paint('#dedee0', '#e61c31', '#343539'),
  magma: paint('#b61034', '#ff5445', '#2c3338'),
  vortex: paint('#1e2025', '#ffce0b', '#363740'),
  camo: paint('#757b83', '#e3ff17', '#181b21'),
  ridge: paint('#252933', '#ee3439', '#9c9fa5'),
  sunset: paint('#ff7412', '#76dbe9', '#262934'),
  shard: paint('#242831', '#cbff10', '#464d53'),
  sponsor: paint('#09254a', '#e7f0f7', '#b2babe'),
  deco: paint('#005447', '#e0b767', '#c7a568'),
  topo: paint('#f1f4f4', '#0656ce', '#162332'),
  orbit: paint('#7010bd', '#00e1ce', '#161d28'),
  hive: paint('#2d3236', '#ffaf10', '#a6aaae'),
  rally: paint('#1152b4', '#fddd14', '#bb884b'),
  strip: paint('#ea3d13', '#16171a', '#ccd1d3'),
  oval: paint('#1155d7', '#ffd430', '#2b323d')
}
