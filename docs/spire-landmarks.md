# Spire Pass landmark studies

Spire condenses several Californian landscapes into a fictional ascent. These are
compositional studies. The source photographs remain on Wikimedia Commons.

* [Pfeiffer Big Sur park entrance](https://commons.wikimedia.org/wiki/File:Pfeiffer_Big_Sur_State_Park_Entrance_Sign.jpg) shows how a dense, cool understory sets off sunlit clearings. In the first ascent and again behind the shoreline, broad fluted trunks rise above the existing low trees. The branches separate as the camera goes past.
* [Pigeon Point](https://commons.wikimedia.org/wiki/File:Pigeon_Point_Lighthouse_%282016%29.jpg) pairs a pale, gently tapering tower with small red-roofed quarters. The lighthouse at 3,240 m sits on its own retained headland so drivers can spot it in silhouette before passing the buildings.
* [Point Sur's lantern gallery](https://commons.wikimedia.org/wiki/File:Point_Sur_Light_Station_%E2%80%93_lantern_room_from_above.jpg) informed the double wire rail, fine mullions, amber lamp and red cap over the dark service room.
* [The Kennedy Mine tailings wheel](https://commons.wikimedia.org/wiki/File:Kennedy_Mining_Wheel.jpg) has a narrow, deep rim and an exposed hub suspended above timber braces. A large wheel on the approach and a separate cable sheave high on the headframe mark the inland mine around 3,775 m. The shaft, hoist houses and cable run share an axis so the works read as connected equipment.

The new bark maps use [Charlotte Baglioni's Metasequoia scan](https://polyhaven.com/a/metasequoia_bark), CC0, as a close relative of coast redwood. The 512 px WebP pair costs about 101 KiB combined. The first version lost the broad furrows in the 550 m chase shot. The [baker](../scripts/bake-redwood.py) uses the scan’s ambient occlusion and displacement to shade cracks between the higher ridges, then adjusts the OpenGL normals to follow the same relief. Software rendering omits the normal map but keeps the furrows. Run `python scripts/bake-redwood.py /path/to/scans` on the four 1K JPEG files listed in the [scan credits](../public/spire/redwood-credits.txt). See the other asset credits in `public/vale`, `public/lido` and `public/caldera`.

For chase-camera review, run `OUT=/tmp/spire-review node scripts/spire-tour.mjs 360 540 3030 3130 3180 3660 3710 3725`.
