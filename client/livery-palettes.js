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
  shark: paint('#20272f', '#afee00', '#202326'),
  apex: paint('#01338c', '#ff7d13', '#f2f3ed'),
  pop: paint('#e82639', '#f5f4f2', '#1d1d24'),
  circuit: paint('#778c9e', '#04e5fc', '#323938'),
  stars: paint('#151724', '#e9a30c', '#b7874c'),
  flame: paint('#171a20', '#ff4117', '#313338'),
  magma: paint('#ffa410', '#ed2332', '#303236'),
  vortex: paint('#081e53', '#20e8b2', '#b0b9bd'),
  camo: paint('#757b83', '#e3ff17', '#181b21'),
  ridge: paint('#252933', '#ee3439', '#9c9fa5'),
  sunset: paint('#181b29', '#ff690f', '#1f2432'),
  shard: paint('#404950', '#c3f416', '#c4f522'),
  sponsor: paint('#1254a4', '#f4efe2', '#edeee9'),
  deco: paint('#0b413d', '#d1af65', '#d3ae73'),
  topo: paint('#fffdf4', '#055dd0', '#272d32'),
  orbit: paint('#820ac2', '#00f6ef', '#171e26'),
  hive: paint('#2d3236', '#ffaf10', '#a6aaae'),
  rally: paint('#1555b9', '#ffe018', '#ca9e56'),
  strip: paint('#ea3d13', '#16171a', '#ccd1d3'),
  oval: paint('#1155d7', '#ffd430', '#2b323d')
}
