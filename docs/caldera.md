# Caldera Run

A 1,964 m lap threads a fictional mining district. The sandstone windows frame the road before a jump and again on the descent home. At the first split, the hoist, ore conveyor and amber lights draw the eye toward Red Vein Mine. The railway crosses the road ahead of the second split. Its moving hoppers help gauge the distance to Eagle Ridge. A riveted green water tank marks the next tightening turn.

## Field references

The links below preserve the photographic and geological studies used for the scenery. The stage combines features of several desert regions with industrial structures from Alaska. All in-game formations, plants, signs, vehicles on the trestle and surface maps in `client/caldera*.js` are original procedural work. The reference photographs stay at their source.

| National Park Service reference | Detail used on the course |
| --- | --- |
| [Arches geology](https://www.nps.gov/arch/learn/nature/geologicformations.htm) and [South Window](https://www.nps.gov/arch/learn/nature/arches.htm) | Tall rock fins, eroded joints and uneven lintels at the start and finish |
| [Delicate Arch](https://www.nps.gov/arch/planyourvisit/delicate-arch.htm) | The two shoulders of a span taper at different rates |
| [Natural Bridges geology](https://www.nps.gov/nabr/learn/nature/geologicformations.htm) | The low, wide span of Owachomo Bridge and exposed cross-bedding |
| [The Needles](https://www.nps.gov/cany/planyourvisit/needles.htm) | Tight groups of jointed pillars with pale capstone and darker grooves |
| [Island in the Sky](https://www.nps.gov/cany/planyourvisit/islandinthesky.htm) | Distinct foreground edges, distant purple shelves and long gaps over the washes |
| [Mesa Verde geology](https://www.nps.gov/meve/learn/nature/geology.htm) | Vertical desert varnish and weathering across individual sandstone beds |
| [Petrified Forest geology](https://www.nps.gov/pefo/learn/nature/geologicformations.htm) | The pale red layers, fans of loose sediment and sparse brush around Nizhoni Point |
| [Arches trees and shrubs](https://www.nps.gov/arch/learn/nature/treesandshrubs.htm) and [Canyonlands plants](https://www.nps.gov/cany/learn/nature/plants.htm) | Low juniper crowns, forked branches and dry grasses in scattered clusters |
| [Tonto cacti](https://www.nps.gov/tont/learn/nature/cacti.htm) and [Arches cacti](https://www.nps.gov/arch/learn/nature/cacti.htm) | Ribbed, asymmetrical saguaro silhouettes and the radial growth of desert plants |
| [Kennecott Mines](https://www.nps.gov/wrst/learn/historyculture/kennecott-mines-national-historic-landmark.htm) | Red mill siding, pale window surrounds, stacked rooflines, the cylindrical entry sign and steep ore-handling structures |
| [McCarthy Road guide](https://www.nps.gov/wrst/planyourvisit/mccarthy-road-guide.htm) | Gilahina's closely spaced timber bents and Kuskulana's deep girder span |

## Rendering and track alignment

- The floor samples the main road and both shortcuts separately. Plant roots, foundation depths and pole bases use the exact triangle interpolation of the rendered floor.
- Sandstone and grit use periodic albedo and normal maps with mipmaps. The sandstone varies bedding, fractures, oxide streaks and near-surface grain. UVs around an arch follow its underside.
- A second UV channel holds contact occlusion under scrub and rock. A CPU projection of the outcrops along the stage sun bakes the colour of shaded terrain into nearby vertices once at load time. The dynamic shadow pass includes only the natural spans, tunnel and rail crossing.
- The mine has a separate excavation and external shell. Its lamps use bright cores, vertex colour on surrounding rock and a single batch of additive halos. The rail cars wrap in matching pairs behind the abutments. Only the train’s position and the rotation of the two hoist wheels change per frame.
- Lamp halos use additive, depth-tested quads. The remaining scenery uses opaque or alpha-tested Three.js materials shared across spatial batches. The stage owns the generated textures and geometry for disposal when the room changes circuit.

## Review notes

The WebGL review used the chase camera 7.25 m behind the sample, 3 m above the local grade, with a 54° vertical field of view. The road and sky were enabled for the final checks. A separate WebGPU smoke test rendered the scenery at 228 m, inside the mine at 332 m, and at the water tank at 1,340 m on Chromium’s software adapter. That test used a neutral road to check material bindings and lighting in isolation. These stations are useful for spotting regressions.

| Distance from start | What to inspect |
| --- | --- |
| 5–108 m | The first window frames the speed pad. Its inner faces need continuous bedding at the edges of the shot. |
| 206–301 m | The shortcut, mine sign, hoist cables and mill should read separately. The low shed previously covered part of the mill sign. |
| 318–367 m, mine route | Keep the exit visible through the curve. Lamp cages, warm reflected light and cyan conduit markers break up the timber ribs. |
| 855–915 m | Both ends of the moving ore train disappear under covered approaches. The cut ends of the diagonals previously looked suspended in front of the cliff. |
| 1,145–1,163 m, ridge route | Check the exposed bridge footings on the inside of the turn. |
| 1,289–1,358 m | The water tank marks the outside of the bend. A large shrub at 1,289 m once crossed the road edge. The plant width now depends on distance from both routes. |
| 1,452–1,517 m | The second arch reveals the downhill section and the upcoming ramp. |
| 1,685–1,705 m | Check that the wide cap above the narrow rock pedestal reads against the sky before the final viaduct. |

For clearance, the main ribbon and both shortcuts were sampled every half metre. Each strip segment was divided into two triangular prisms extending 10 m vertically above the road. Clipping the scenery triangles against all 9,480 prisms found no intersections at three train positions, including both ends of its travel. The full 9 m half-width was retained on the main line even where the road narrows, with 3.25 m on each side of the cuts.

A separate frustum check sampled 593 views at four-metre intervals on the same routes. The median was 25 visible scenery meshes and 110,352 triangles. The 95th percentile was 39 meshes and 167,664 triangles. The peak was 45 meshes and 188,011 triangles. Up to 19,516 triangles are eligible for the directional shadow pass before shadow-frustum culling. These figures cover the Caldera scenery alone. They exclude road furniture, pavement, cars, effects and post-processing.
