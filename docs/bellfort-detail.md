# Bellfort Vale close-up study

The camera positions below follow the circuit spline. Use `OUT=/tmp/vale-study node scripts/course-detail.mjs vale` for repeatable 800 × 450 frames. The cameras look sideways and up from the track to expose construction details that the normal chase view misses.

## Orchard, 2,540 m

The [downy oak in Tuscany](https://commons.wikimedia.org/wiki/File:Quercus_pubescens_Tuscany.jpg) has a visible fork, a low centre of gravity and distinct layers of growth. Small gaps allow sky and field colours through the outline. The first comparison frame showed a tall green wall, with a straight vertical seam running through the nearest crown.

The closer trees now have tapering trunks, five tapered limbs and five outer lobes surrounding two top sections. Sunlit ends pick up a warmer green. The leaf shader fades narrow profiles on WebGL and WebGPU. The last pass removed the centre fold that could expose a straight slice of colour. Distant clumps still use two intersecting planes, which can become apparent against clear sky. The ground mesh and leaves share the same frustum culling method as the road. Individual trunks use the existing spatial batches.

## Market, 3,834 m

The [Grand Fauconnier](https://commons.wikimedia.org/wiki/File:Maison_du_Grand_Fauconnier_4.jpg) and [Grand Veneur](https://commons.wikimedia.org/wiki/File:Maison_du_Grand_Veneur.jpg) show the depth of a paired lancet opening and the long sill shadows below it. [Lagrasse](https://commons.wikimedia.org/wiki/File:Lagrasse_rue.jpg) shows how repaired lime render and rough masonry look in the same street. Compare the centre house and the two close shop bays on the right.

The first frame showed a solid peach wall, pitch-black windows and stone joints climbing diagonally up the sides. The second used a scanned wall with exposed stones and aligned the stone courses with the ground floor. The next pass recessed the openings behind projecting jambs, added timber fanlights above the shop doors and split the reflective glass with glazing bars. The panes use rough sky reflections and a shaded lower edge. The first close-up still showed three identical doors with repeated grain, hinge heights and fanlights. The new bays cut back into the facade. A shallow entrance, a deep store door and a potter’s stall now have different widths, hardware and sky reflections. The stall has a counter and two rows of turned jars inside a 1.54 m recess. Look at the changing angle from the right-hand side of the street to check that the jars stay behind the jamb as the car enters the bend.

The [Plaster Stone Wall 01 scan](https://polyhaven.com/a/plaster_stone_wall_01) by Charlotte Baglioni provides the diffuse and normal maps. [Credits and licensing](../public/vale/credits.txt) cover the local assets.

## Keep, 1,000 m

The [Carcassonne aerial](https://commons.wikimedia.org/wiki/File:1_carcassonne_aerial_2016.jpg) shows irregular vegetation climbing the defensive line. The [gatehouse studies](citadel.md) cover its masonry. A close look at the right foreground turret revealed a stretched strip on the centre merlon. Each face now carries a local stone chart and a projecting cap. The arch blocks use the same masonry as the towers, with alternating stone colours and shaded lower edges. On the tall tower, a band of repaired stone and pale mortar runs below the hanging banner. Look under the corbels and around the sill ends for darker seepage. The wall above the arch carries streaks of runoff from the parapet.

## Abbey, 3,580–3,712 m

The [south wall](https://commons.wikimedia.org/wiki/File:Sainte_Chapelle_-_Details_Vitrail_Mur_Sud.jpg) at Sainte-Chapelle shows how the dark leading separates the red and blue glass. The [west rose](https://commons.wikimedia.org/wiki/File:Sainte_Chapelle_-_Rosace.jpg) uses much denser tracery around its perimeter. In the [upper chapel](https://commons.wikimedia.org/wiki/File:Paris_Sainte-Chapelle_Innen_Oberkirche_Westwand_3.jpg), gold ribs stand out against a dark blue ceiling. The Bellfort design borrows those colours and proportions for an original curved vault wide enough to race through.

The first chase view showed three repeating panels and gaps above each arch. The new windows alternate four designs behind raised lead bars. Look for the smaller painted arches under the sill, the gold edges of the vault ribs and the radial pattern above the entrance. A first pass projected too much colour across the driving line. Soft shafts now fall along the edges of the bend. The light is baked into additive decals that follow the road grade.

Run `python3 scripts/bake-vitrail.py` with Pillow and NumPy to regenerate the original glass and ceiling atlas, domestic diamond panes and light maps. The photographs are used for study only.
