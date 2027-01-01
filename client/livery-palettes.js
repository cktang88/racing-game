// Suggested body, accent and wheel paint for each catalogue photograph.
// Fitting a wrap alone keeps the driver's own colours. Matching all three
// channels is an explicit edit and takes a single Undo to revert.
const paint = (color, accent, rims) => ({ color, accent, rims })
export const palettes = {
  stock: paint('#ff5a14', '#101620', '#e2bf80'),
  stripes: paint('#174fc4', '#e6153c', '#f1ede5'),
  flame: paint('#180b23', '#ff4313', '#ffa126'),
  sponsor: paint('#ec2938', '#0d1527', '#172338'),
  wave: paint('#0b1751', '#05f6e5', '#ff5baf'),
  stars: paint('#5027c8', '#ffd325', '#ffe4a1'),
  rally: paint('#f6f1d7', '#da162b', '#ffffff'),
  tide: paint('#175069', '#31cdea', '#d8f9ff'),
  topo: paint('#132526', '#e6a94d', '#c68b40'),
  shard: paint('#3d4857', '#c4f522', '#c4f522'),
  circuit: paint('#211342', '#f23692', '#13eaff'),
  apex: paint('#df1320', '#ef2429', '#fff3de'),
  sunset: paint('#371663', '#ff426e', '#ffb05a'),
  blossom: paint('#fae9dc', '#ed357b', '#b66c7a'),
  deco: paint('#063833', '#f5bc62', '#ebb961'),
  camo: paint('#817c5c', '#bccc6a', '#222331'),
  pop: paint('#ffcf08', '#ff3150', '#0d1630'),
  slalom: paint('#f5f1de', '#f47218', '#c6371d'),
  shark: paint('#6f826b', '#da1624', '#162029'),
  vortex: paint('#151726', '#80ff33', '#ccccda'),
  ridge: paint('#3068ae', '#86dffe', '#e8faff'),
  magma: paint('#33262b', '#ff6318', '#fd5423'),
  tag: paint('#047574', '#ff3686', '#ffe238'),
  orbit: paint('#381077', '#31e3ff', '#ea9bfb'),
  strip: paint('#ea3d13', '#15161c', '#d6d5cb'),
  groupa: paint('#1a2542', '#eb2733', '#ffffff'),
  endurance: paint('#2b3037', '#e0ff19', '#171d25'),
  oval: paint('#1155d7', '#ffd430', '#2b323d'),
  hive: paint('#202329', '#ffb000', '#f9c64a')
}
