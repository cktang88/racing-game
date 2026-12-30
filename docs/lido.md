# Costa Lido

Costa Lido winds 2.79 km around two headlands. On the first, the driver passes through the waterfront market and under a pair of cable cars before choosing the Marina Cut. The lighthouse points toward a second headland. An aqueduct spans both the climb to the castle and the return alongside the hotel. Three shortcuts offer different angles on the coast.

## Art references

Real locations supplied material and construction references. The street plan, arch, buildings, boats and vegetation are original game scenery. The links open the source photographs and credits.

- Positano at [sunset][coast0], in [panorama][coast1] and [from the water][coast2] helped set the spacing between houses. Bright walls alternate with dark green gaps. Setbacks make each row break through the roofline below.
- The [Amalfi Coast][coast3], [Sentiero degli Dei][coast4] and [Amalfi panorama][coast5] guided the layered cliffs. The [seaward view][coast6], [town centre][coast7] and [Chiostro del Paradiso][coast8] show how piers and deep arcades carry a pale, sunlit parapet.
- [Capri harbour][coast9], [its coastline][coast10] and [the Faraglioni][coast12] supplied scale cues for the rigging, limestone stacks and natural opening. Shopfronts, stairs and shaded terraces came from [Atrani][coast11], [Vernazza][coast14], [Castello Doria][coast13] and [Vernazza harbour][coast15].
- [Villa Rufolo][coast16] and [Ravello's coastal view][coast17] informed the garden layers, hanging flowers and broad pine canopy above an open trunk.

The [Castello reference register](lido-castello-refs.md) includes the masonry, harbour, aerial tramway and market studies. The [shoreline reference register](lido-refs.md) includes close views of palms, boats, lighthouses and viaducts. The visual benchmark used publisher galleries. These screenshots set targets for contrast, scale and legibility without providing any game assets.

- [The Crew Motorfest][motorfest] makes the race line readable through [dense festival decoration][2698940-01]. In the [seaside chase][2698940-10], clear water and sky remain visible between the palms. Lido groups the palms along the quay in twos and threes, leaving the rock arch visible between them.
- [Forza Horizon 6][forza] uses broken [woodland shadows][2483190-03] to separate nearby foliage from the road. The track gets canopy shadows on top of the broader shade cast by the terrain.
- [Asphalt Legends][asphalt] shows the value of [one clear landmark silhouette][1815780-03] and [an open horizon beside the car][1815780-04]. The bell towers and sea arch mark distinct stages of a lap.

## Materials and light

[Texture credits and licences](../public/lido/credits.txt) cover ten Poly Haven CC0 sources and the original artwork. The two limestone scans each use matched colour, tangent-space normal, packed occlusion and roughness, and displacement maps. Geometry carries the major faults, eroded shelves, arch opening and angled seams. Dark lower ledges and denser vegetation break up bright faces. A separate sandstone block scan supplies the aqueduct, gatehouses and hotel plinth. The full renderer uses its normal, roughness and occlusion maps. The software path uses the colour scan alone.

The original atlases include shop signs, ironwork, patterned roof domes, painted shutters and individually shaded foliage. The palm trunks taper and lean. Their fronds follow bent strips with a central ridge. Umbrella pines have high forks under angled sprays of needles and leaves. These alpha-tested sprays are visible edge-on at some angles. Jacaranda and privet-sized leaves add finer detail along the lower branches.

### Daylight and shore

At the lighthouse, 1,412 m into the lap, the old harbour backdrop put a second sun to the right of the main light. It also repeated the same waterfront behind the Marina Cut sign near 1,015 m. The [reference register](sky-refs.json) covers 37 sky captures and 18 coastal views. Each entry records the original source, creator, URL of the studied image, and the position of its brightest sample as horizontal fraction and elevation in degrees. Only [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) supplies pixels for the new sky.

The [sky bake](../scripts/bake-clouds.mjs) finds the bright disk in the 4K radiance capture and lowers the cloud bank around it. The brightest spot faces the same way as the sun, water reflection and shadow camera. The east shore faces the village. The west view is across a [2,816 × 2,816 height field](../scripts/coastal-range.mjs) with direct sunlight, terrain shadow and haze. Two samples per azimuth resolve the peaks. The camera sees one 4,096 × 1,408 WebP texture, cropped vertically around the horizon to save memory. There is no distant terrain mesh. A second 1,024 × 512 map supplies specular reflections, including a dark lower hemisphere for reflections below the waterline. Local probes add the actual road and buildings.

To reproduce the sky, place the [4K HDR](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/kloofendal_48d_partly_cloudy_puresky_4k.hdr) in the current directory and run the commands below with ImageMagick 7 and Chromium installed. The game already contains the outputs. No downloads or authoring tools are required at play time.

```sh
node scripts/bake-clouds.mjs kloofendal_48d_partly_cloudy_puresky_4k.hdr
# Lossless lighting requires ImageMagick 7 with WebP support
node scripts/bake-light.mjs lido
node scripts/bake-starters.mjs lido delta vale
node scripts/bake-local-light.mjs lido
```

The road, sky and static scenery use one sun direction. During circuit selection a small orthographic depth field records occlusion from major terrain and building faces. It tints shaded vertices and projects broad patches of shade onto the main road and the three shortcuts. A second projection follows individual trunks and treetops over crests. The shadows approximate indirect light under canopies. They do not darken a car or item that passes underneath. Dynamic racer shadows remain a separate renderer feature.

## Close review

- **31 m, camera toward the shops.** One shutter pattern dominated entire blocks. Some front doors opened above the sloping verge. The shop atlas now combines shutters, window boxes, striped awnings and ironwork. Stone landings and steps meet the lower street. A stretched UV strip on the wall below the flowers needed a separate start coordinate.
- **138 m, before the arch.** A pale rectangular church foundation met the hillside with no visible weight. Masonry plinths, columns and a garden now cover the transition. The first pass also put light grey vegetation above darker rock because the two materials used different fog. A single marine haze model now covers the stacks and their plants.
- **285–341 m, ascent beside Tideway.** Drops of shade follow stained joints in the limestone. The rock above each shelf now meets an irregular fringe of plants. The [Atrani ravine][coast11] shows these shadowed seams and overlapping crowns.
- **697–784 m, villas to the headland.** The projection used to fold back on the crest, stretching the stone into a striped wedge. The texture now follows the surface over the lip, with a shared horizontal scale across the profile. The nine cliff strips now contain 21,816 triangles with consistent UV orientation. [The regression test](../test/limestone.test.js) checks orientation and bounds texture stretch along both tangent directions.
- **704 m, above the turn.** A bare slope exposed the coarse hillside mesh. An early zigzag wall exaggerated the problem. Following the contours keeps each citrus plot nearly level, with fieldstone between the crowns as in [Amalfi seen from the water][coast6]. These plots reuse the masonry and plant textures.
- **Marina Cut.** The landward edge of the lower route briefly crossed the upper road's stone support. The top of the seawall now follows the lower of the two decks through a split.
- **21–36 m, shop steps and café.** Eighteen tree roots sat inside stair or landing footprints along the course. Each shop now has steps fitted to the local slope. The placement check reserves at least 0.8 m for each trunk beside those steps. Shorter plants reveal the stone coping. Across the road, canvas hangs in scallops under tilted parasols. Pale paving and a thin iron railing define the edge of the quay.
- **262–314 m, Tideway.** Straight crossbeams stopped short of the sloping deck. The new segmental arches meet the road along its full curve between piers. Pale rims and darker soffits let a driver read the depth from either side of the fork.
- **359–579 m, offshore stacks.** The surface appeared to turn into horizontal ribbons over the tops. The texture charts now follow the profile around a closed seam, including the 90 sea stacks checked on the original waterfront. The [quay tests](../test/lido-quay.test.js) cover the seams, palm crowns and stair clearance.
- **1,412–1,432 m, lighthouse bend.** The earlier palms collapsed into narrow downward spikes. The new fronds open in a spiral with upright spears, broad outer arcs and older, hanging leaves. At a distance, look for the daylight between crowns. The lighthouse has a flared gallery, deep reveals around its windows and a glazed lantern. A sailboat's jib and mainsail catch the light at different angles. Masts are offset from nearby palm trunks on the principal approaches.

## Districts and sightlines

- **623–711 m, Mercato.** The stalls occupy gaps between the quay palms. Three garlands and five triangular shade sails pick out the corner. A driver can see the pad and the changing direction of the chevrons under the fabric.
- **755–905 m, Funivia.** The wires should first appear against sky. From the launch ramp, the paired cabins cross the road at different heights. Each moves as one mesh on the same curve as its haul cable. The first set of cables dipped too low over the outside of the climb. Lifting the boarding platform and reducing sag gives the lowest point on each cabin more than 16 m of clearance in the road test.
- **1,506 m and 2,554 m, aqueduct.** Look up from each side of the climb to see the same two tiers. Angled joints below the cap and a recessed ceiling reveal the thickness of each arch. The road and the jump ramp pass inside the same bay.
- **1,834 m, high gate.** A round tower meets the slope in a flared footing, with darker stone and patches of scrub where it reaches the cliff. Look for amber lanterns under the soffit and daylight between the tree crowns beyond.
- **1,966–2,158 m, Castello.** The upper road uses the smaller of two vaults. A lit sconce and carved bands define the pier between the lanes. An early version left its band unsupported and a crown sticking through the wall. The arches now meet the same stepped pier.
- **2,150–2,345 m, harbour.** Three matching profiles flattened the waterline in the first pass. One boat now carries two swept masts and differently cut sails, and the nearer open stern has rails, folded umbrellas and deck chairs. The staging leaves the turn markers in front of the rigging.
- **2,340–2,510 m, Bella Riva.** A patinated dome, a bowed portico and a red carpet pick out the waterfront hotel. The carpet follows the individual treads and risers. Hedges extend below the terrace to meet the ground.

[District tests](../test/lido-castello.test.js) trace the vaults from across both lanes, check the market canopy height, sweep the tramway over a complete cycle and check the expanded sunlight field.

## From the market to the sand

| Mercato · 595 m | The beach · 779 m |
| --- | --- |
| [![Striped stalls, customers and palms under stretched shade sails](racing/field/lido-market.webp)](racing/field/lido-market.webp) | [![The bottom of the cove, with tyre tracks in the sand and the jump ahead](racing/field/lido-sand.webp)](racing/field/lido-sand.webp) |

At 218 m, look for the first customers under the café umbrellas. Four groups of stallholders and shoppers line the market later in the lap. All eleven figures share the [spectators’ models and textures](gallery-crowd.md). The [placement check](../test/lido-people.test.js) checks their footing on the sloped paving and their clearance from counters, tables, posts and surf.

On the right at [681 m](racing/field/lido-steps.webp), look for flights of stone steps with iron handrails, clay caps and boxes of oleander. The narrow houses borrow from [Manarola’s Scalinata Giulio Pezzali](https://commons.wikimedia.org/wiki/File:Scalinata_Guilio_Pezzali_Manarola_-_Riomaggiore_%28IT42%29_-_2022-08-29_-_2.jpg). The broader landings take their cue from [the shopfronts in Amalfi](https://commons.wikimedia.org/wiki/File:Amalfi_%2824509020234%29.jpg).

As the last stalls pass, watch for the [wave at the wall](racing/field/lido-crest.webp). The cobbles give way to sand at 714 m. Follow the damp strip past the dunes, where close pairs of tyre grooves arc through the bend. The [soft edge](racing/field/lido-edge.webp) rises and falls on each side, leaving the view open to the sea. At 858 m the lane climbs back onto stone. The next [breaker](course-action.md) hits by the aqueduct on the return.

## Faro over the bay

The three [display aircraft](lido-refs.md#the-air-display-over-the-bay) sweep past the launch straight and climb over the limestone stacks. A second pass crosses the water off Castello. The two approaches are timed to your own car near 130 m and 1,975 m. Once committed, the team keeps flying even if you brake. Sound reaches you from the earlier position of the aircraft after travelling across the bay. The cockpit glazing, wing tips, inlets, fins and stripes of all three aircraft share one draw. One more draws the three smoke ribbons. Each sample follows an earlier exhaust position with wind, turbulence and a fade determined by time and distance. A replay can seek directly into a pass. The paddock and reduced motion mode omit it.

To check clearance I sampled all three fuselage centres every 10 ms against 377,590 triangles of high ground, plantings and structures. The nearest approach on the east side was 7.64 m from the lower wing aircraft to a tree on the far side of a stack. Earlier pitch-up increased that to 11.60 m. The nearest western stack was 20.37 m away. Each half span is about 5.5 m. The [formation tests](../test/lido-air.test.js) check the velocity, repeat period, trail position, smoke opacity and the distance from the route where the aircraft appear.

## Marea 7 over the Marina Cut

[![Sunlight on a curve of stone paving beside the timber rails of the marina](racing/field/lido-terrace.webp)](racing/field/lido-terrace.webp)

From the marina at 1,083 m, follow the fan of cobbles downhill around the water. The inner line runs alongside the timber pier. On the outer line the curve takes you through the shade of the hillside as you approach the jump.

[![A yellow and red flying boat climbs off the bay over the stone parapet beyond Marina Cut](racing/field/lido-marea.webp)](racing/field/lido-marea.webp)

At the harbour jump near 1,255 m a [flying boat](lido-refs.md#marea-7-over-the-marina-cut) climbs between the sailing fleets. Water pours from two doors and falls back into the bay as the aircraft banks over the road. Listen for the propellers crossing to the right while the spray hisses off to the left. The approach follows each driver's pace. Once the aircraft commits to the climb, it flies on even if you brake. Reduced motion and spectator cameras omit the pass.

The hull and spinning propellers take two draws. The spray borrows the breakers’ two particle pools. [Flight tests](../test/lido-scoop.test.js) project the hull through the chase camera at four speeds, on the flat and in midair, in landscape and phone portrait. They also check two drivers arriving seven seconds apart, the sound’s pitch and direction, and where the drops land.

## Rendering checks

A camera sweep sampled the main line and all three detours every 2 m for 1,609 positions. Counts include scenery after frustum and distance checks. The road, signs, sky, drivers, HUD and post-processing have separate costs.

| Camera                           | Median draws | Median triangles | Peak draws | Peak triangles |
| -------------------------------- | -----------: | ---------------: | ---------: | -------------: |
| Landscape, 54°                   |           62 |           62,977 |        109 |        152,915 |
| Landscape, 54° at reduced detail |           60 |           61,333 |        108 |        152,263 |
| Portrait, 68°                    |           45 |           35,355 |         87 |        105,294 |

The full scenery holds 501,813 triangles in 418 meshes and 20 local WebP textures totalling 2,283,392 bytes on disk. Opaque triangles in large batches are grouped into 24 m cells at build time. Each frame the renderer compacts visible index ranges and preserves nearby off-camera shadow casters. It leaves transparent triangles in their original order. With sun shadows enabled the landscape sweep submits a median of 66,533 scenery triangles to the colour pass. Railings, flower sprays and other fine details share two distance bands. A lower render scale shortens both bands. The geometry check also verified that each texture belongs to a material the stage releases on circuit changes.

A second sweep clipped opaque scenery triangles against the road corridor at 0.5 m intervals, including the narrower detours. The final pass covered 6,434 positions and found no intersections from 2 cm to 10 m above the deck from edge to edge on the main road and all three detours. It followed the pitch at each sample and checked the base meshes before material displacement.

The visual review used Chromium's software rasterizers. It included a fast preview for placing geometry and full race images for checking visibility under motion blur, shadows and glare. The camera sweeps measure scene complexity. Hardware frame rates and phone thermals still need measurements on real devices.

## Remaining limits

The moored yachts and garden canopies are static. Moving foam follows the base of each sea stack, while the main water surface belongs to the sky renderer. The streetscape is designed for a rear chase camera. Moving the camera behind the houses or under the road can reveal folded foliage, closed arches and simplified foundations.

[coast0]: https://commons.wikimedia.org/wiki/File:Positano_Sunset.JPG
[coast1]: https://commons.wikimedia.org/wiki/File:Positano_Panoramic_view.jpg
[coast2]: https://commons.wikimedia.org/wiki/File:Amalfi_Coast_from_boat.jpg
[coast3]: https://commons.wikimedia.org/wiki/File:Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg
[coast4]: https://commons.wikimedia.org/wiki/File:Sentier_des_dieux-Positano-gb.JPG
[coast5]: https://commons.wikimedia.org/wiki/File:Amalfi_panorama_I.jpg
[coast6]: https://commons.wikimedia.org/wiki/File:Amalfi_sea_view_Italy.JPG
[coast7]: https://commons.wikimedia.org/wiki/File:View_of_Amalfi.JPG
[coast8]: https://commons.wikimedia.org/wiki/File:Amalfi-Chiostro_del_paradiso.jpg
[coast9]: https://commons.wikimedia.org/wiki/File:Capri_harbour_from_Anacapri_2013.jpg
[coast10]: https://commons.wikimedia.org/wiki/File:Capri_coastline.jpg
[coast11]: https://commons.wikimedia.org/wiki/File:Atrani.jpg
[coast12]: https://commons.wikimedia.org/wiki/File:Faraglioni%2C_Capri%2C_Italy.jpg
[coast13]: https://commons.wikimedia.org/wiki/File:Tower_Castello_Doria.jpg
[coast14]: https://commons.wikimedia.org/wiki/File:Vernazza-2017-Luka-Peternel.jpg
[coast15]: https://commons.wikimedia.org/wiki/File:Trident_fishing_gallaeus.jpg
[coast16]: https://commons.wikimedia.org/wiki/File:Int%C3%A9rieur_Villa_Rufolo.jpg
[coast17]: https://commons.wikimedia.org/wiki/File:Ravello_Italy_coast.JPG
[motorfest]: https://store.steampowered.com/app/2698940/
[forza]: https://store.steampowered.com/app/2483190/
[asphalt]: https://store.steampowered.com/app/1815780/
[2483190-03]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/d4b81f0cafcfba410371e53bd696fb5cc9b434c0/ss_d4b81f0cafcfba410371e53bd696fb5cc9b434c0.1920x1080.jpg?t=1797379308
[2698940-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
[2698940-10]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_d2d56e13c0ce8fd4d4950f71d706a6f4b14c5247.1920x1080.jpg?t=1791551745
[1815780-03]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/c7c127df23ae3eeec23fc8fbcc3e00cda47017c9/ss_c7c127df23ae3eeec23fc8fbcc3e00cda47017c9.1920x1080.jpg?t=1797347796
[1815780-04]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/1800daf6243148aa542832fc7e89cc3244eabcd9/ss_1800daf6243148aa542832fc7e89cc3244eabcd9.1920x1080.jpg?t=1797347796
