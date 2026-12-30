# Spire Pass · close-up studies

## Fir Hollow, 51 m

[Keila spruce](https://commons.wikimedia.org/wiki/File:Kuusk_Keila-Paldiski_rdt_ääres.jpg) shows an uneven skirt with hanging branchlets. In the [Entlebuch meadow](https://commons.wikimedia.org/wiki/File:Aebnistettenflue_entlebuch_03.JPG), the sun catches the branch ends while the trunk is nearly black. The original close-up showed a uniform teal cone with level stripes. The new [atlas](../public/spire/firs.webp) varies the lower trunk, branch span and droop. Its [offline baker](../scripts/bake-spire.py) synthesizes three spruce crowns from projected, overlapping whorls. The last quarter holds two redwood branch profiles.

[Val Trupchun](https://commons.wikimedia.org/wiki/File:Val_Trupchun.jpg) shows thinner, shorter growth near the upper limit of the forest and breaks across steep scree. I varied the treeline by position, reduced crown height near it, and darkened the ground under the branches. An initial trial left a straight vertical seam down the closest tree. The revised roadside silhouettes pivot around the trunk and extend below the sampled terrain. Distant firs still use two crossed planes, so individual leaves and fully volumetric branches have limits in unusually close or overhead shots.

## Among the trunks, 488 m

[![Monarchs lift over wheel tracks in the redwoods on the approach to Fir Hollow](racing/field/spire-grove.webp)](racing/field/spire-grove.webp)

Look past the ferns on the right. The banks of needles slope down to the tyre ruts. Gaps between the trunks let the sun pick out the uneven edge of the trail. The short timber nose at the fork separates the two routes. The rest of the open trail runs straight into roots and brush.

## High crossing, 1,954 m

[![Three planes cross above the span as the car approaches a boost strip](racing/field/spire-flight.webp)](racing/field/spire-flight.webp)

The towers stand at 2,000 and 2,176 m. The deck drops 5.5 m between them, an average grade of just over 3%. The steeper descent starts beyond the second tower. The [grade checks](../test/spire.test.js) sample the centreline every half metre. The [structural checks](../test/spire-bridge.test.js) follow all 64 stays from the deck to the towers and check the girders on both curved approaches.

The [Golden Gate tower view](https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_tower_views_01.jpg) and [underside](https://commons.wikimedia.org/wiki/File:Below_Golden_Gate_Bridge.jpeg) show highlights along built-up steel flanges, deep shadows below the truss and a fine rhythm of secondary members. The fictional crossing uses cable stays. Pylons now carry raised ribs, collars and seams. Yellow ferrules pick out the dark sockets at road level. The underside has a lower chord and alternating views through the braces from the road below. The steelwork shares one instanced mesh. The 64 stays share another. Each cable has a round sheath with a smooth highlight along its length. The [flypast check](../test/aerobatics.test.js) follows the wingtips past the stays on both sides of the towers.

## Return pass, 2,680 m

At [Susten Pass](https://commons.wikimedia.org/wiki/File:Susten.jpg) gullies and projecting beds maintain their texture even on the steepest cuts. The previous UV projection stretched a few long stripes across the whole wall. The revised cliffs use the dominant face axis and the existing [Rock Face 03](https://polyhaven.com/a/rock_face_03) scan, credited in [Caldera’s surface ledger](../public/caldera/credits.txt). A short height-field trace toward the sun cools the sheltered rock.

A 55° vertical camera at 16∶9, 720 m far plane, 2 m above the centreline and aimed 44 m forward submitted 56,832 to 82,944 terrain triangles at stations 200, 1,040, 1,945 and 3,232 m in full detail. The previous unculled grid had 204,800. The finer grid costs more memory and preparation time. The counts exclude scenery, vehicles and post-processing.

## Follow-up after the first review

The full-resolution atlas now retains all 2,048 × 1,024 samples from the bake. Slightly sparser branch whorls and finer tips show patches of sky at the right edge of the fir close-up. The canopies share one 177 KiB WebP with a small version in the Caldera starter pack. The main crossing now uses a recessed web between thin flanges and individual plates at the diagonal connections. At the exit of the foundry deck a narrow rubber seal and two weathered edges separate the two types of paving.

## Pacific descent

The high crossing points toward a sunset from [The Sky Is On Fire](https://polyhaven.com/a/the_sky_is_on_fire) by Greg Zaal and Rico Cilliers, [CC0](https://polyhaven.com/license). Run `node scripts/bake-spire-sky.mjs the_sky_is_on_fire_4k.hdr` on the 4K Radiance source to crop out the town, align the opening in the clouds with the coast road and rebuild the panorama, horizon and environment textures. Sky and sun glitter share one direction on WebGL and WebGPU. The exposed shelf gives way to the light station and 450 metres of packed dirt at 3,590–4,040 m. Mudlark keeps its grip there. The deeper patches and soft shoulders still have separate entry and exit effects.

## Redwoods at 550 and 615 m

Compare the horizontal branches in [Founders Grove](https://commons.wikimedia.org/wiki/File:Founders_Grove_Loop_Trail_-_Humboldt_Redwoods_State_Park_-_DSC02496.JPG) with the low brush in [Rockefeller Forest](https://commons.wikimedia.org/wiki/File:Rockefeller_Forest_Sequoia_sempervirens.jpg) and the cooler bark on [Avenue of the Giants](https://commons.wikimedia.org/wiki/File:CA_254_Avenue_of_the_Giants.jpg). In the first game frame a whole upright fir grew out of each redwood branch. Its flat bottom cut across the rock behind it. A first replacement rounded the silhouette but repeated the same upturned crescent and left green flecks detached from the ground. The next bakes varied the density of the needles, spread out the branches and moved the shade onto the underlying rock. The next pass added short upright saplings at the base of the trees, angled across the slope. At 615 m, the branch profiles still formed repeated crescents in front of a bare cliff. Opening gaps between the twigs, growing secondary sprays and varying the height of the first live branch left daylight between limbs. A wider forest bench supports a second layer of young trees. Their crowns lean with the slope and turn toward the camera to avoid a dark vertical seam.

The trunk and arm dimensions vary with a fixed seed. Branches still use paired cutouts. Check the side view at 550 m for their foreshortening as the eye crosses the branch axis. Rebuild the atlas with `python scripts/bake-spire.py` and refresh the starter packs with `node scripts/bake-starters.mjs`.

The atlas shrank from 211,558 to 166,334 bytes at the same decoded resolution. Only the roadside firs need their positions updated as the camera moves. The [forest regression test](../test/spire-forest.test.js) sweeps the camera from 550 to 555 m. Across all batches containing moving crowns, the combined update ranges cover 9,396 of 45,468 position components on the reduced geometry path and 15,252 of 77,220 at full detail. These figures measure buffer ranges. Culling and browser upload scheduling determine actual traffic.
