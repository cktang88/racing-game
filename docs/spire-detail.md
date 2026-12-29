# Spire Pass · close-up studies

## Fir Hollow, 51 m

[Keila spruce](https://commons.wikimedia.org/wiki/File:Kuusk_Keila-Paldiski_rdt_ääres.jpg) shows an uneven skirt with hanging branchlets. In the [Entlebuch meadow](https://commons.wikimedia.org/wiki/File:Aebnistettenflue_entlebuch_03.JPG), the sun catches the branch ends while the trunk is nearly black. The original close-up showed a uniform teal cone with level stripes. The new [atlas](../public/spire/firs.webp) varies the lower trunk, branch span and droop. Its [offline baker](../scripts/bake-spire.py) synthesizes four original crowns from projected, overlapping whorls.

[Val Trupchun](https://commons.wikimedia.org/wiki/File:Val_Trupchun.jpg) shows thinner, shorter growth near the upper limit of the forest and breaks across steep scree. I varied the treeline by position, reduced crown height near it, and darkened the ground under the branches. An initial trial left a straight vertical seam down the closest tree. The revised roadside silhouettes pivot around the trunk and extend below the sampled terrain. Distant firs still use two crossed planes, so individual leaves and fully volumetric branches have limits in unusually close or overhead shots.

## High crossing, 1,954 m

The [Golden Gate tower view](https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_tower_views_01.jpg) and [underside](https://commons.wikimedia.org/wiki/File:Below_Golden_Gate_Bridge.jpeg) show highlights along built-up steel flanges, deep shadows below the truss and a fine rhythm of secondary members. The fictional crossing uses cable stays. Pylons now carry raised ribs, collars and seams. Yellow ferrules pick out the dark sockets at road level. The underside has a lower chord and alternating views through the braces from the road below. All these parts use the shared instanced bridge batch.

## Return pass, 2,680 m

At [Susten Pass](https://commons.wikimedia.org/wiki/File:Susten.jpg) gullies and projecting beds maintain their texture even on the steepest cuts. The previous UV projection stretched a few long stripes across the whole wall. The revised cliffs use the dominant face axis and the existing [Rock Face 03](https://polyhaven.com/a/rock_face_03) scan, credited in [Caldera’s surface ledger](../public/caldera/credits.txt). A short height-field trace toward the sun cools the sheltered rock.

A 55° vertical camera at 16∶9, 720 m far plane, 2 m above the centreline and aimed 44 m forward submitted 56,832 to 82,944 terrain triangles at stations 200, 1,040, 1,945 and 3,232 m in full detail. The previous unculled grid had 204,800. The finer grid costs more memory and preparation time. The counts exclude scenery, vehicles and post-processing.

## Follow-up after the first review

The full-resolution atlas now retains all 2,048 × 1,024 samples from the bake. Slightly sparser branch whorls and finer tips show patches of sky at the right edge of the fir close-up. The four crowns share one 207 KiB WebP with a small version in the Caldera starter pack. The main crossing now uses a recessed web between thin flanges and individual plates at the diagonal connections. At the exit of the foundry deck a narrow rubber seal and two weathered edges separate the two types of paving.

## Pacific descent

The high crossing points toward a sunset from [The Sky Is On Fire](https://polyhaven.com/a/the_sky_is_on_fire) by Greg Zaal and Rico Cilliers, [CC0](https://polyhaven.com/license). Run `node scripts/bake-spire-sky.mjs the_sky_is_on_fire_4k.hdr` on the 4K Radiance source to crop out the town, align the opening in the clouds with the coast road and rebuild the panorama, horizon and environment textures. Sky and sun glitter share one direction on WebGL and WebGPU. The exposed shelf gives way to the light station and 450 metres of packed dirt at 3,590–4,040 m. Mudlark keeps its grip there. The deeper patches and soft shoulders still have separate entry and exit effects.
