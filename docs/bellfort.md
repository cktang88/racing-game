# Bellfort Vale · Occitania, 1380

Three laps of 4,069.5 m wind from the market to the high keep and back through the wheat fields. A full lap offers 13 ramps, 19 boost strips and ten pickup rows. [Siege and abbey studies](racing/tour/vale-sources.md) · [Chase gallery](chase-review.md#bellfort-vale)

In an earlier build, ten scripted races with all five cars averaged 3m 17s. See the [driving trials](track-judge.md) for the control methods and finishing order.

| Gatehouse · 988 m | Mill · 2,192 m |
| --- | --- |
| [![Cut stone under the wheels at the gate](racing/field/bellfort-gate.webp)](racing/field/bellfort-gate.webp) | [![Oak ramp and wheat fields below the mill](racing/field/bellfort-mill.webp)](racing/field/bellfort-mill.webp) |
| **Orchard · 2,557 m** | **Market · 3,879 m** |
| [![A cart crosses the dry earth in the orchard](racing/field/bellfort-orchard.webp)](racing/field/bellfort-orchard.webp) | [![A cart in the cobbled street between timber storefronts](racing/field/bellfort-market.webp)](racing/field/bellfort-market.webp) |

[Drive through the siege with sound](racing/field/siege.mp4). At the gate a stone sails over the battlements. Follow the left wall as the next shot knocks out the blocks beside the bend. The car carries a shield into the gate and fires a Bolt on the way out.

[![The two knights race past the centre of the tilt](racing/field/joust-strike.webp)](bellfort-joust.md)

Look right at the orchard bend, around 2.9 km. The knights charge again at the market bend near 3.3 km, before the Belfry fork. [See both jousts and the photo references](bellfort-joust.md). Each charge follows your car.

## The streets by the abbey

[![The market square at 3,808 m, with a cart under an awning and painted timber façades on both sides](racing/field/bellfort-houses.webp)](racing/field/bellfort-houses.webp)

As you leave the abbey, look for the shadows cast by the projecting upper floors. The workshops have space for carts and goods beside their doors. Spot the striped fabric above the stalls and the timber frames over the yard entrances. The cobbled street widens at a stone lozenge before the last cart.

[Mirepoix’s market square](https://commons.wikimedia.org/wiki/File:Mirepoix_square_in_summer.JPG) guided the depth of the covered walkways. The [overhangs in York](https://commons.wikimedia.org/wiki/File:The_Shambles_Overhangs.jpg) and [Little Hall in Lavenham](https://commons.wikimedia.org/wiki/File:Little_Hall%2C_Lavenham.jpg) supplied comparisons for how far the upper storeys can project and how the timber divides the plaster. Bellfort is a fictional town in southern France.

## Where to pass

- **Guild Row, 196–435 m.** Move right before the first fork. The lane dips four metres below the main route. Watch for merging traffic as the houses open up.
- **Millrace, 1,820–2,070 m.** The right fork drops six metres. Watch the mill sails for the next bend. The ramp is on the right, with a broad dirt shoulder inside the turn. Keep left as the hay cart rolls across the right lane at 2,580 m.
- **Belfry, 3,350–3,570 m.** Take the raised right fork before the last market turn. Follow the stained-glass arcade from 3,580 to 3,712 m. The second wagon moves on the left at 3,898 m. Hold the right half of the road to pass it cleanly.

To reproduce the four current camera views, run `TRACK=vale HD=1 node scripts/spire-tour.mjs 988 2192 2557 3879`.

## Earlier camera tests

The [gate](racing/bellfort-gate.jpg), [mill](racing/bellfort-mill.jpg), [orchard](racing/bellfort-orchard.jpg) and [market](racing/bellfort-market.jpg) from the earlier build show the original painted roads and race furniture.

[Watch the six-second first-pass chase capture](racing/bellfort.mp4). This silent review reel shows the four locations **before** the revisions pictured above. It uses the simulation, scripted steering and a chase camera without the HUD. Each cut contains 18 frames at 12 fps. The reviewer used it to identify broken chain silhouettes, sideways mill sails and dark tyre marks. [Read the photographic comparisons](visual-critique.md).

The table compares the same chase run within a metre at each station. Counts come from Three.js on the software render path. That build used four times the spacing in each direction on the outer grid, retaining the original sampling under the road. Added buildings and foliage cost some extra draws. The counts exclude the HUD and post-processing and cannot predict live FPS.

| Location | Initial triangles | Revised triangles | Initial → revised draws |
| --- | ---: | ---: | ---: |
| Gate | 495,774 | 383,444 | 71 → 71 |
| Mill | 567,140 | 450,901 | 90 → 101 |
| Orchard | 497,141 | 380,818 | 90 → 98 |
| Market | 579,472 | 462,318 | 98 → 102 |

To reproduce with Chromium, run `FRAMES=1 node scripts/course-film.mjs vale 998 2191 2557 3841`. Set `OUT` to change the frame directory or `CHROMIUM` to select another browser binary.

## Historical studies

This fictional course draws on southern French architecture and later illustrations of medieval agriculture. Oak rails follow the farm tracks. The keep has a low stone parapet. Look for the shield-shaped direction boards and the gold arrows painted across the launch planks.

- The [Carcassonne aerial](https://commons.wikimedia.org/wiki/File:1_carcassonne_aerial_2016.jpg) shows the offset towers and concentric defences. See the [fortress studies](citadel.md) for masonry, window and roof references.
- The early fifteenth-century [March](https://commons.wikimedia.org/wiki/File:Les_Très_Riches_Heures_du_duc_de_Berry_mars.jpg) and [July](https://commons.wikimedia.org/wiki/File:Les_Très_Riches_Heures_du_duc_de_Berry_juillet.jpg) illuminations place field workers and crops below fortified skylines. [Cold Newton’s ridge and furrow](https://commons.wikimedia.org/wiki/File:Cold_Newton_ridge_and_furrow.jpg) informed the irregular field strips.
- The [Walraversijde wagon](https://commons.wikimedia.org/wiki/File:Walraversijde27.jpg) inspired the open timber rack and spoked wheels. The scarlet lozenge identifies moving carts from a distance. The [village studies](hamlet.md) cover regional stone houses, market stalls and the windmill.
