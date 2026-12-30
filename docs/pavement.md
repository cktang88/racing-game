# Road materials and light

See [Reading the road](roadside.md) for the current surface, verge and wayfinding on every circuit. The asphalt study applies to Nami and Lido’s city grid.

See the [material and lighting references](pavement-sources.md) and the [six-circuit road study](surface-photo-study.md) for photographs, camera positions and shader costs.

## Rebuild the six tiles

Get the 1K JPEGs for `Diffuse`, `arm` and `nor_gl` from the [Asphalt Pit Lane manifest](https://api.polyhaven.com/files/asphalt_pit_lane) and [Clean Asphalt manifest](https://api.polyhaven.com/files/clean_asphalt). [Asphalt Pit Lane](https://polyhaven.com/a/asphalt_pit_lane) and [Clean Asphalt](https://polyhaven.com/a/clean_asphalt) are by Dimitrios Savva, [CC0](https://polyhaven.com/license). Preserve the original filenames. With Python 3, Pillow, NumPy and SciPy installed, run these commands from the repository root.

```sh
python3 scripts/bake-asphalt.py path/to/scans
node scripts/bake-starters.mjs
```

The two colour layers use local contrast at the size of one stone and at the size of a small cluster. Their midtones modulate a painted canvas in overlay mode. The base sets the colour of the binder. The larger data maps remain linear. The green channel carries variations in roughness and the red channel carries ambient occlusion. The gradient of each scan's cavity map adds matching relief to the original normals. The baker renormalizes the vectors before encoding.

On dry tracks a 4.5 m tile covers 384 pixels of the 1536-pixel colour canvas. The baker varies the spacing of stones over four copies of the scan. The offsets wrap on each edge and the tangent slopes follow the same change of coordinates. Removing much of the broad lean of the scan prevents regular bands in direct sun. Repairs and tyre paths follow the length of each circuit.

Nami’s 2.25 m tile covers 192 pixels. Water collects over a much larger area, across all three lanes with two drainage patterns per 18 m of travel. All three tracks use 512-pixel normal and packed maps. The simulated grain covers about 11.7 mm per colour texel.

[See the road before and after the material changes](validation.md#asphalt-under-a-moving-car).

## What the eye sees

An exposed stone, a wet pore and a puddle can occupy the same patch of road. They return different amounts of sky, sun and headlight glare. In [these photographs](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/), the bright reflection changes sharply at the edge of a puddle while the stone remains legible under a thin film.

- **Exposed aggregate** uses [energy-preserving Oren–Nayar diffuse reflection](https://jcgt.org/published/0014/01/06/) on the physical materials. The scatter parameter varies between hardpan, road and metal. The GGX highlight has a separate roughness from the scan and tyre paths. Dry asphalt is a dielectric with a model index of 1.48 and about 3.75% normal-incidence reflectance. The [Filament material guide](https://google.github.io/filament/main/filament.html) describes these parameters.
- **Wet pores** trap light. We approximate the loss of diffuse return with an absorption factor tied to water coverage. This term is stronger on brick than steel. The [wet-material study](https://graphics.ucsd.edu/~henrik/papers/rendering_wet_materials/) and [Sébastien Lagarde's notes](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/) explain the real transport. The game uses a fitted response and does not trace rays inside stone.
- **Open water** adds a smooth specular lobe in proportion to coverage. Three's clearcoat assumes a normal-incidence reflectance of 4%. The maximum strength here is 0.39. The lap wear map weakens the film in swept tyre paths and broadens the reflected light there. Its angular falloff is an approximation. The substrate still breaks up reflections near the margins. Raised droplets, angular glints and projected neon share the same drainage data. Large pools have their own shallow banks.
- **Light sources** include the sky, sun, headlights, shop signs and lamps. Asphalt itself has zero emission. The harbour bakes diffuse spill at the road vertices. A separate pass projects the narrow reflection onto the film. Fine variation at roughly seven millimetres breaks the reflection into many tiny highlights.

These parameters are shared by [Three.js physical materials](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) on WebGL and WebGPU. The software fallback uses a diffuse material on dry roads.

## Wear over a complete lap

Run `node scripts/bake-wear.mjs` after editing a spline, the dimensions of the wheels or the source of the tyre paths. Refresh `node scripts/bake-starters.mjs` afterward. Pass a list of track IDs after `bake-wear.mjs` to limit regeneration. The offline pass follows the contact widths, wheel spacing and launch grid. It adds broad abrasion, resurfacing bands and a deposit of grit that extends farther into Caldera than Costa Lido. Frequent tyre contact clears loose grit. Loose banks damp the adjacent road over the actual mud or sand footprint. The shader reads the same single packed texture for tint, roughness and shoulder dust on each renderer.

Watch the first jump on Caldera from 92 to 132 m. Three pairs of faint rubber marks bend in from different pickup lines towards the foot of the ramp. Each tyre has a softer shoulder and a slight weave. Where the paths overlap, the stone looks darker and smoother. This cue follows the wheel tracks, so it stays visible with the arrows out of frame. It has no effect on grip or speed.

The repair mask is derived from [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01) by Rob Tuytel, [CC0](https://polyhaven.com/license). The scan spans 30 metres, enough to show tyre arcs and branching cracks between the stones. A narrow dark seam is sealed with a smoother bead of tar. Repaired bands have a darker edge with an irregular shoulder and a different age from the road. They are applied only to asphalt and follow the circuit's distance coordinates. The same patch appears on every lap. The mask lives in `scripts/source` and costs no runtime fetch or shader sample.

To replace the source mask, get the original [4K diffuse JPEG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/aerial_asphalt_01/aerial_asphalt_01_diff_4k.jpg) and run the commands below. The source images are offline inputs. Browser builds use the baked WebPs.

```sh
python3 scripts/bake-joints.py /path/to/aerial_asphalt_01_diff_4k.jpg
node scripts/bake-wear.mjs
node scripts/bake-starters.mjs
```

## Compare the chase camera

Inspect full frames and 200% crops of the road beside the rear tyres. Use the same car, speed and camera in each pass. The gallery stills are visual references. They use different exposures, resolutions and scene lighting.

| Reference | Driving test | Check |
| --- | --- | --- |
| [The Crew Motorfest, 01][2698940-01] | Costa Lido at 1412 m | Look for the palm shadow and paint breaking up the sun path at the lighthouse. |
| [Assetto Corsa EVO, 15][3058630-15] | Costa Lido at 36 m and 704 m | Look for rough aggregate in shade and darker curved deposits at the apex. |
| [Need for Speed Heat, 02][1222680-02] | Costa Lido at 190 m and 220 m | Check the edge of the approaching ramp and the darker bank of mud after it. |
| [Asphalt Legends, 03][1815780-03] | Caldera Run at 108 m, 480 m and 514 m | Check that the orange sand reads clearly against road in sun and shade. |
| [The Crew Motorfest, 02][2698940-02] | Nami Crossing at 788 m | Compare the wet material with reflected tail lights and the harbour wall. |

[2698940-01]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/ss_933b5c1de0571f4e0c26c39ca3a4f68a314b2e38.1920x1080.jpg?t=1791551745
[3058630-15]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3058630/12003fa72186e5f969b049907eca2ef848054b36/ss_12003fa72186e5f969b049907eca2ef848054b36.1920x1080.jpg?t=1797852484
[1222680-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1222680/ss_6994870577a41882c458cd00d852d8092116c81c.1920x1080.jpg?t=1777414224
[1815780-03]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1815780/c7c127df23ae3eeec23fc8fbcc3e00cda47017c9/ss_c7c127df23ae3eeec23fc8fbcc3e00cda47017c9.1920x1080.jpg?t=1797347796
[2698940-02]: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/404d4a443efc6ff31eab3902e932f836ee83ec94/ss_404d4a443efc6ff31eab3902e932f836ee83ec94.1920x1080.jpg?t=1791551745

## Split lanes and merge visibility

A driver at 216 km/h travels 16 metres in 0.27 seconds. Look first for the advance board. Nami’s three splits have a triangle of paint at the fork and a 12 m taper at the merge. The five other circuits follow the local edge material through each fork. Spire’s Fir Hollow has a single log above the drop. On Lido the two pier shortcuts use timber and the Castello fork has stone along the edge.

On Nami the median ends in a pair of low steel shoes. Its end stays under 25 mm tall for the first and last 2.6 m of each divider, giving the rear axle and diffuser room to cross as the car finishes a merge. The striped kerbs narrow to a point and the beam rolls down to the top of the concrete. The orange cushion sits farther back, on a bolted saddle at the grade of the main carriageway. It has four corrugated bays and a separate warning lamp. The cushions sit beyond the drivable surface, where the rails already handle contact.

Each shortcut follows the transverse position and tile phase of the main lane at both ends. Between those joins, length follows the curved branch with a small stretch to take up the remaining fraction of a tile. The separate wear map stays in race-distance coordinates. Check with `node --test test/divider.test.js test/road-wear.test.js`.

### Visual sources

- [Gdańsk](https://commons.wikimedia.org/wiki/File:Gda%C5%84sk_Zaspa_-_road_junction_%28ubt%29.jpg) shows taper and wear. [Arkansas](https://commons.wikimedia.org/wiki/File:040i_ar_exit_241a.jpg) shows the white lines opening at a fork. [Connecticut](https://commons.wikimedia.org/wiki/File:Exit_Gore_in_Connecticut.png) shows nested hatching from far away.
- [Verona interchange](https://commons.wikimedia.org/wiki/File:Crash_Cushion_System.png) shows the two reflective triangles and layered orange rails. [San Bruno](https://commons.wikimedia.org/wiki/File:Impact_attenuator%2C_San_Bruno_3.jpg) shows the ribs, top crossbars and anchors. [Sacrificial barrels](https://commons.wikimedia.org/wiki/File:FitchBarrels2008.jpg) and a [mobile unit](https://commons.wikimedia.org/wiki/File:Impact_Attenuator_In_Auckland.jpg) were also reviewed. These are references only. The model, lights and procedural paint are original.

## Districts and alternate roads

The decks use [CC0 scans from Poly Haven](https://polyhaven.com/license). Each row links to the source asset. The files in `public/road/sections` come from the 1K JPEG diffuse, arm and OpenGL normal maps.

| Deck | Asset | Artist |
| --- | --- | --- |
| slab | [Cracked Concrete 02](https://polyhaven.com/a/cracked_concrete_02) | Charlotte Baglioni |
| piazza | [Patterned Cobblestone](https://polyhaven.com/a/patterned_cobblestone) | Rob Tuytel |
| quayside | [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni |
| pier | [Dark Wooden Planks](https://polyhaven.com/a/dark_wooden_planks) | Amal Kumar |
| steel | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | Rob Tuytel |
| hardpan | [Road Damaged 2](https://polyhaven.com/a/road_damaged_2) | Dimitrios Savva |
| foundry | [Hangar Concrete Floor](https://polyhaven.com/a/hangar_concrete_floor) | Dimitrios Savva |
| dock | [Chipped Concrete](https://polyhaven.com/a/chipped_concrete) | Amal Kumar |
| brick | [Red Sandstone Pavement](https://polyhaven.com/a/red_sandstone_pavement) | Amal Kumar |
| sky | [Dirty Concrete](https://polyhaven.com/a/dirty_concrete) | Rob Tuytel |

To rebuild them, use the asset identifiers in `client/districts.js` and get the JPEGs from `https://api.polyhaven.com/files/<asset>`. Save the three maps as `<asset>_Diffuse.jpg`, `<asset>_arm.jpg` and `<asset>_nor_gl.jpg` in one directory. Run `node scripts/bake-surfaces.mjs /path/to/directory` with ImageMagick 7. Rebuild the barriers with `node scripts/bake-rails.mjs`, then refresh `node scripts/bake-starters.mjs`.

Each deck material has a single mesh per circuit. A separate shared mesh feathers short weathered joints on dry roads. All three tile layers follow the distance travelled on that road, including the inside shortcuts. The unique tyre marks use race distance instead, so lighting and rubber stay in place over district boundaries. Nami retains the wet road film and the underlying drain pattern across surfaces.

The deck baker uses the same texture coordinates for the relief, roughness, colour and cavity of each detail. On Caldera's trestle, recessed fasteners have a polished rim, a dark head and a break in the reflection where two plates meet. Lido has chipped stone, pale saw cuts and weathered boards. On Nami, mortar interrupts the wet reflection in the arcade. The baker restores the average colour in linear light and centers the normal slopes before encoding. A stronger surface texture therefore leaves the weather and time of day consistent.

## Current roadside materials

[Edge profiles](../client/edge-material.js) select stone and timber in the two historic towns, soil at the redwoods, sand on the beach and piles of loose volcanic rock on Caldera. Compare [Spire’s open bank](racing/feedback/rail.jpg) with [the beach at 790 m](racing/field/lido-edge.webp). On both, the shoulder mesh is wound from left to right so the upper surface is visible from the driver’s seat. The impact effects and sound use the same profile as the geometry.

### Earlier parapet and cable study

The table below records the earlier race barriers, including discarded rail, cable and hazard-paint treatments on Caldera and along Lido’s coast. Nami still uses the urban metal system.

The four original profiles on a circuit used one indexed mesh for the coloured faces, coping, kerbs and rails. The bolts, shadows around panel edges, roughness, metal and bump relief live on registered strips. Separate silver and reflective posts use near-field instances. Cable, W-beam and double-rail gaps are open to the view beyond them. At a fork the anti-scrape shoe and upper rails lower at different rates to keep both bumpers clear.

| Location | Roadside reference | Detail checked at speed |
| --- | --- | --- |
| Lido cliff | [Amalfi Drive](https://en.wikipedia.org/wiki/Amalfi_Drive) | Mortared stone retains the drop. Pale projecting coping keeps the line visible in shadow. |
| Lido marina and market | [Balusters](https://en.wikipedia.org/wiki/Baluster), [painted tile](https://en.wikipedia.org/wiki/Azulejo) | Yacht-blue stripes and white twin rails give way to bronze caps and green floral bands. |
| Caldera works | [Traffic barriers](https://en.wikipedia.org/wiki/Traffic_barrier), [ore transports](https://en.wikipedia.org/wiki/Open-pit_mining) | The two folds cast changing specular bands on the steel and the hazard paint sits below them. |
| Caldera salt | [Bonneville Speedway](https://en.wikipedia.org/wiki/Bonneville_Speedway) | A white toe board and three low cables leave the pale horizon visible. |
| Nami dry dock and expressway | [Port of Yokohama](https://en.wikipedia.org/wiki/Port_of_Yokohama), [Shuto Expressway](https://en.wikipedia.org/wiki/Shuto_Expressway) | Orange bumpers at the docks, cream wave inlay on the open viaduct and red lacquer in the shopping arcades all accept local light. |

`node scripts/bake-rails.mjs` uses three CC0 scans already in the build. [Rock Wall 04](https://polyhaven.com/a/rock_wall_04) by Charlotte Baglioni and Dario Barresi, [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) by Rob Tuytel and [Chipped Concrete](https://polyhaven.com/a/chipped_concrete) by Amal Kumar supply the surface grain. Dimensions and motifs are drawn in the baker. After rebaking run `node scripts/bake-starters.mjs` so each circuit gets fresh fallback images.
At low chase height the top of the kerb occupies more of the view than the face. The Lido and Caldera maps include chipped joints, scrape marks, soil deposits, slotted drains and recessed tie-downs on that strip. Dark recesses sit in the relief and roughness maps so their edges still catch side light. These details reuse the existing atlas and draw call. The old inspection points at 754 m on Lido and 495 m and 892 m on Caldera now show sand and volcanic rock.
