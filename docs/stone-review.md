# Stone, glass and tyre effects

These are 800 × 450 captures from the game. The first column uses `17448e8`. The chase camera follows the same car down the centre line at 40 m/s, with shadows and the WebGL film pass enabled. Open either frame to compare the surface under the front of the car and the road just beyond it.

| Before | Revised |
| --- | --- |
| ![Appian approach with broad blue joints](racing/stone/appia-before.jpg) | ![Weathered basalt and umbrella pines, 555 m](racing/stone/appia.jpg) |
| ![Striped windows and a modern barrier](racing/stone/vault-before.jpg) | ![Bellfort, 3590 m. Leaded windows, gilded ribs and broken pools of light](racing/stone/vault.jpg) |

## Close inspection

The detail camera uses the same station, elevation, angle and lens for each pair. It leaves out the car and motion blur. These capture the material and scenery passes as they were reviewed, so a later change to lighting or planting can differ from the chase frame above.

| Before | Revised | Review finding and change |
| --- | --- | --- |
| ![Old basalt](racing/stone/delta-basalt-before.jpg) | ![Slab joints and flaked edges](racing/stone/delta-basalt.jpg) | **Via Imperia**. Deep blue mortar and round bevels made the road look padded. Each basalt slab now samples a different part of a rock scan. A shared height field aligns fissures, edge wear, tangent normals and roughness. |
| ![Sharp transition](racing/stone/delta-spill-before.jpg) | ![Sand feathered over the paving](racing/stone/delta-spill.jpg) | **Circus approach, 6010 m**. A first attempt to scatter sand left a straight line in the light. The overlay now shares the sand’s wear map, normals and base coordinates. A second UV set controls the irregular five-metre fade. Physics still changes at the original boundary. |
| ![Earlier arena](racing/stone/delta-arena-before.jpg) | ![Revised arena](racing/stone/delta-arena.jpg) | **Arena**. Stone parapets pick up splash staining at wheel height. The track has darker wear along the paths most driven. |
| ![Earlier triumphal arch](racing/stone/delta-arch-before.jpg) | ![Revised arch](racing/stone/delta-arch.jpg) | **Arch**. Carved bands and recessed courses cast smaller shadows across weathered travertine. |
| ![Earlier floor](racing/stone/vale-setts-before.jpg) | ![Stone setts at tyre height](racing/stone/vale-setts.jpg) | **Bellfort**. A raking view tests the joint spacing and how worn stone catches the light. The cloister shoulder is polished stone and the farms use packed earth. |
| ![Earlier nave](racing/stone/vale-glass-before.jpg) | ![Painted vault and leaded medallions](racing/stone/vale-glass.jpg) | **Abbey**. Repetitive primary stripes gave no sense of scale. The first detailed windows stretched the medallions sideways. Sampling the atlas at its physical aspect and clipping at the arch preserves the shapes. |
| ![Earlier market](racing/stone/vale-market-before.jpg) | ![Market buildings](racing/stone/vale-market.jpg) | **Market**. World-axis projections skewed courses on angled facades. Wall charts follow the tangent of the wall and keep courses horizontal through a full turn. |
| ![Earlier keep](racing/stone/vale-keep-before.jpg) | ![Keep with revised materials](racing/stone/vale-keep.jpg) | **Keep**. Curved surfaces need a seam and independent vertical scale. Repeating the same projection around a corner collapses the stone pattern. |

### Two rejected lighting passes

| First pass | Second pass |
| --- | --- |
| ![First floor projection](racing/stone/vault-first.jpg) | ![Second vault pass](racing/stone/vault-second.jpg) |
| The glass colour spread across too much of the driving line. | Bright gold and the red shoulder drew attention away from the turn. |

The final pass darkens the bronze, varies each shaft and cools the floor under the vault. The projection is baked into an additive texture that follows the curved floor. It approximates the light from the glass. A hard sun boundary is still visible at the portal. Fine foliage and repeated masonry are easier to spot in still frames than at race speed.

## Tyre feedback

These are staged WebGL effects checks at controlled speeds and charges. They show the progression before the final small reduction in streak length and mist opacity. The charge gauge and the reward use the same underlying drift state. Reduced motion keeps the gauge and removes the spark fan.

| First charge | Sustained drift | Full charge |
| --- | --- | --- |
| ![Cyan sparks](racing/stone/0032.jpg) | ![Amber sparks](racing/stone/0110.jpg) | ![Iridescent fan](racing/stone/0195.jpg) |

| Spire Pass | Nami Crossing |
| --- | --- |
| ![Dust plumes in the mine](racing/stone/dust.jpg) | ![Spray on the wet road](racing/stone/spray.jpg) |

Dust, shale, sand and mud share a batched trail. Droplets and mist respond to wheel contact and speed. Fast drift sparks reuse the contact pool, with a smaller budget for nearby opponents.

## Photographic studies and generated target

[Via Appia](https://commons.wikimedia.org/wiki/File:Via_appia.jpg) informed slab shape and verge planting. [Sainte-Chapelle](https://commons.wikimedia.org/wiki/File:Sainte_Chapelle_-_Upper_level_1.jpg) informed the ratio of lead to glass, star ground and narrow supports. [Lagrasse](https://commons.wikimedia.org/wiki/File:Lagrasse_rue.jpg) shows the scale of joints in street masonry. Further sources include the [Arch of Constantine and Roman monuments](rome-monuments.md), [Appian Way and Circus models](racing/tour/delta-sources.md), [Bellfort architecture](bellfort-detail.md) and [landscape studies](racing/tour/vale-sources.md).

The generated concept below combines two early game views with the Via Appia and Sainte-Chapelle photographs. It was used for visual critique only. All frames above come from the renderer.

[![Generated visual target for the two historical circuits](racing/stone/target.png)](racing/stone/target.png)

### Materials and reproduction

The basalt bake uses Amal Kumar’s [Dark Rock](https://polyhaven.com/a/dark_rock). Parapets use Rob Tuytel’s [White Sandstone Blocks 02](https://polyhaven.com/a/white_sandstone_blocks_02) and Dimitrios Savva’s [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding). The source scans are CC0. The [basalt](../scripts/bake-basalt.mjs), [parapet](../scripts/bake-parapet.mjs) and [leaded glass](../scripts/bake-vitrail.py) generators run offline. The concept and review frames stay outside the game download.

```sh
TRACK=delta OUT=/tmp/rome node scripts/spire-tour.mjs 555 6010
TRACK=vale OUT=/tmp/vale node scripts/spire-tour.mjs 3590 3630
OUT=/tmp/detail node scripts/course-detail.mjs delta vale
```

### Rendering cost

The WebGL chase captures report these draw and triangle counts for one frame. They include the car, shadows and track. The biggest cost is the extra material batches inside the abbey. These counts do not predict frame rate on a particular phone.

| View | Draw calls, before → after | Triangles, before → after |
| --- | ---: | ---: |
| Via Imperia, 555 m | 281 → 294 | 481,591 → 496,705 |
| Bellfort Vale, 3590 m | 143 → 199 | 531,340 → 551,902 |

New surface detail shares the existing scan coordinates. The procedural feather mask is allocated once per historic track and shared across its transitions. The shared Lido starter texture file stays at 280,234 bytes.
