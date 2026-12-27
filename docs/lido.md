# Costa Lido

The course follows a high street above the water. The open shore stays on the driver's left. Stucco shops, stone pines and the first bell tower lead up to the rock arch. Above Tideway, the villas give way to bands of exposed limestone. The lower Marina Cut looks back toward the arcades carrying the town's next bend. A striped lighthouse and red-roofed shops mark the last stretch home.

## Art references

Real locations supplied material and construction references. The street plan, arch, buildings, boats and vegetation are original game scenery. The links open the source photographs and credits.

- Positano at [sunset][coast0], in [panorama][coast1] and [from the water][coast2] helped set the spacing between houses. Bright walls alternate with dark green gaps. Setbacks make each row break through the roofline below.
- The [Amalfi Coast][coast3], [Sentiero degli Dei][coast4] and [Amalfi panorama][coast5] guided the layered cliffs. The [seaward view][coast6], [town centre][coast7] and [Chiostro del Paradiso][coast8] show how piers and deep arcades carry a pale, sunlit parapet.
- [Capri harbour][coast9], [its coastline][coast10] and [the Faraglioni][coast12] supplied scale cues for the rigging, limestone stacks and natural opening. Shopfronts, stairs and shaded terraces came from [Atrani][coast11], [Vernazza][coast14], [Castello Doria][coast13] and [Vernazza harbour][coast15].
- [Villa Rufolo][coast16] and [Ravello's coastal view][coast17] informed the garden layers, hanging flowers and broad pine canopy above an open trunk.

The [shoreline reference register](lido-refs.md) includes close views of palms, boats, lighthouses and viaducts. The visual benchmark used publisher galleries. These screenshots set targets for contrast, scale and legibility without providing any game assets.

- [The Crew Motorfest][motorfest] makes the race line readable through [dense festival decoration][2698940-01]. In the [seaside chase][2698940-10], clear water and sky remain visible between the palms. Lido groups the palms along the quay in twos and threes, leaving the rock arch visible between them.
- [Forza Horizon 6][forza] uses broken [woodland shadows][2483190-03] to separate nearby foliage from the road. The track gets canopy shadows on top of the broader shade cast by the terrain.
- [Asphalt Legends][asphalt] shows the value of [one clear landmark silhouette][1815780-03] and [an open horizon beside the car][1815780-04]. The bell towers and sea arch mark distinct stages of a lap.

## Materials and light

[Texture credits and licences](../public/lido/credits.txt) cover the nine Poly Haven CC0 sources and the original artwork. The two limestone scans each use matched colour, tangent-space normal, packed occlusion and roughness, and displacement maps. Geometry carries the major faults, eroded shelves, arch opening and angled seams. Dark lower ledges and denser vegetation break up bright faces.

The original atlases include shop signs, ironwork, patterned roof domes, painted shutters and individually shaded foliage. The palm trunks taper and lean. Their fronds follow bent strips with a central ridge. Umbrella pines have high forks under angled sprays of needles and leaves. These alpha-tested sprays are visible edge-on at some angles. Jacaranda and privet-sized leaves add finer detail along the lower branches.

### Daylight and shore

At the lighthouse, 1,412 m into the lap, the old harbour backdrop put a second sun to the right of the main light. It also repeated the same waterfront behind the Marina Cut sign near 1,015 m. The [reference register](sky-refs.json) covers 37 sky captures and 18 coastal views. Each entry records the original source, creator, URL of the studied image, and the position of its brightest sample as horizontal fraction and elevation in degrees. Only [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) supplies pixels for the new sky.

The [sky bake](../scripts/bake-clouds.mjs) finds the bright disk in the 4K radiance capture and lowers the cloud bank around it. The brightest spot faces the same way as the sun, water reflection and shadow camera. The east shore faces the village. The west view is across a [2,816 × 2,816 height field](../scripts/coastal-range.mjs) with direct sunlight, terrain shadow and haze. Two samples per azimuth resolve the peaks. The camera sees one 4,096 × 1,408 WebP texture, cropped vertically around the horizon to save memory. There is no distant terrain mesh. A second 1,024 × 512 map supplies specular reflections, including a dark lower hemisphere for reflections below the waterline. Local probes add the actual road and buildings.

To reproduce the sky, place the [4K HDR](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/kloofendal_48d_partly_cloudy_puresky_4k.hdr) in the current directory and run the commands below with ImageMagick 7 and Chromium installed. The game already contains the outputs. No downloads or authoring tools are required at play time.

```sh
node scripts/bake-clouds.mjs kloofendal_48d_partly_cloudy_puresky_4k.hdr
node scripts/bake-light.mjs lido
node scripts/bake-local-light.mjs lido
```

The road, sky and static scenery use one sun direction. During circuit selection a small orthographic depth field records occlusion from major terrain and building faces. It tints shaded vertices and projects broad patches of shade onto both routes. A second projection follows individual trunks and treetops over crests. The shadows approximate indirect light under canopies. They do not darken a car or item that passes underneath. Dynamic racer shadows remain a separate renderer feature.

## Close review

- **31 m, camera toward the shops.** One shutter pattern dominated entire blocks. Some front doors opened above the sloping verge. The shop atlas now combines shutters, window boxes, striped awnings and ironwork. Stone landings and steps meet the lower street. A stretched UV strip on the wall below the flowers needed a separate start coordinate.
- **138 m, before the arch.** A pale rectangular church foundation met the hillside with no visible weight. Masonry plinths, columns and a garden now cover the transition. The first pass also put light grey vegetation above darker rock because the two materials used different fog. A single marine haze model now covers the stacks and their plants.
- **285–341 m, ascent beside Tideway.** Drops of shade follow stained joints in the limestone. The rock above each shelf now meets an irregular fringe of plants. The [Atrani ravine][coast11] shows these shadowed seams and overlapping crowns.
- **697–784 m, villas to the headland.** The projection used to fold back on the crest, stretching the stone into a striped wedge. The texture now follows the surface over the lip, with a shared horizontal scale across the profile. Across all 13,536 triangles in the five cliff strips, the number of inverted UV triangles fell from 2,092 to zero. [The regression test](../test/limestone.test.js) checks orientation and bounds texture stretch along both tangent directions.
- **704 m, above the turn.** A bare slope exposed the coarse hillside mesh. An early zigzag wall exaggerated the problem. Following the contours keeps each citrus plot nearly level, with fieldstone between the crowns as in [Amalfi seen from the water][coast6]. These plots reuse the masonry and plant textures.
- **Marina Cut.** The landward edge of the lower route briefly crossed the upper road's stone support. The top of the seawall now follows the lower of the two decks through a split.
- **21–36 m, shop steps and café.** Eighteen tree roots sat inside stair or landing footprints along the course. Each shop now has steps fitted to the local slope. All 258 tree roots in the placement check clear the treads and landings by at least 1.39 m. Shorter plants reveal the stone coping. Across the road, canvas hangs in scallops under tilted parasols. Pale paving and a thin iron railing define the edge of the quay.
- **262–314 m, Tideway.** Straight crossbeams stopped short of the sloping deck. The new segmental arches meet the road along its full curve between piers. Pale rims and darker soffits let a driver read the depth from either side of the fork.
- **359–579 m, offshore stacks.** The surface appeared to turn into horizontal ribbons over the tops. Following the rock profile around the closed seam removes all 2,760 reversed triangles in the texture coordinates of 86 stacks. The [quay tests](../test/lido-quay.test.js) cover the seams, palm crowns and stair clearance.
- **1,412–1,432 m, lighthouse bend.** The earlier palms collapsed into narrow downward spikes. The new fronds open in a spiral with upright spears, broad outer arcs and older, hanging leaves. At a distance, look for the daylight between crowns. The lighthouse has a flared gallery, deep reveals around its windows and a glazed lantern. A sailboat's jib and mainsail catch the light at different angles. Masts are offset from nearby palm trunks on the principal approaches.

## Rendering checks

A camera sweep sampled the main line and both detours every 2 m for 916 positions. Counts include scenery after frustum and distance checks. The road, signs, sky, drivers, HUD and post-processing have separate costs.

| Camera                           | Median draws | Median triangles | Peak draws | Peak triangles |
| -------------------------------- | -----------: | ---------------: | ---------: | -------------: |
| Landscape, 54°                   |           64 |           77,234 |        125 |        161,568 |
| Landscape, 54° at reduced detail |           61 |           76,636 |        120 |        161,076 |
| Portrait, 68°                    |           43 |           54,304 |         97 |        135,153 |

The complete scene holds 244,809 triangles in 305 spatial batches and 17 local WebP textures totalling 2,177,328 bytes on disk. Railings, flower sprays and other fine details share two distance bands. A lower render scale shortens both bands. The geometry check also verified that each texture belongs to a material the stage releases on circuit changes.

A second sweep clipped opaque scenery triangles against the road corridor at 0.5 m intervals, including the narrower detours. The final pass covered 3,661 positions and found no intersections from 2 cm to 10 m above the deck from edge to edge on the main road and both detours. It followed the pitch at each sample and checked the base meshes before material displacement.

The visual review used Chromium's software rasterizers for both WebGL and WebGPU. The WebGPU test included the direct first frame and the subsequent screen-space lighting pipeline. The art comparisons used a frozen road, sky, car and camera so changes to those systems would not mask scenery defects. The camera sweeps measure scene complexity. Hardware frame rates and phone thermals still need measurements on real devices.

## Remaining limits

The boats and garden canopies are static. Moving foam follows the base of each sea stack, while the main water surface belongs to the sky renderer. The streetscape is designed for a rear chase camera. Moving the camera behind the houses or under the road can reveal folded foliage, closed arches and simplified foundations.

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
