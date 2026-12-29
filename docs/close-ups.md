# Trackside close-ups

The first three sections document an earlier pass on the courses. Open either image for the full frame. The left column shows `75fdcf7`. Both sides use the same lens, station, height, direction and full-detail geometry setting. The [independent review](photo-verdict.md) records two rounds of criticism against the linked photographs. The last pass after review darkened the Spire expansion joint and removed the fold in Bellfort’s leaves.

The [inspection camera](../scripts/course-detail.mjs) uses WebGL with shadows and ACES tone mapping at 800 × 450. Antialiasing, post-processing, cars and HUD are off to expose edges. Run `OUT=/tmp/detail node scripts/course-detail.mjs spire vale delta`. The original Delta Crown cameras are available at revision `531e739`. The current script captures [Via Imperia](#via-imperia) for `delta`. Each study below links to the original reference photographs, with source notes for the artwork used in game.

## [Bellfort Vale · photographic references](bellfort-detail.md)

| Before | Revised |
|---|---|
| [![Market before](racing/detail/vale-market-before.jpg)](racing/detail/vale-market-before.jpg) | [![Market after](racing/detail/vale-market-after.jpg)](racing/detail/vale-market-after.jpg) |
| [![Orchard before](racing/detail/vale-orchard-before.jpg)](racing/detail/vale-orchard-before.jpg) | [![Orchard after](racing/detail/vale-orchard-after.jpg)](racing/detail/vale-orchard-after.jpg) |
| [![Keep before](racing/detail/vale-keep-before.jpg)](racing/detail/vale-keep-before.jpg) | [![Keep after](racing/detail/vale-keep-after.jpg)](racing/detail/vale-keep-after.jpg) |

## [Spire Pass · photographic references](spire-detail.md)

| Before | Revised |
|---|---|
| [![Fir before](racing/detail/spire-fir-before.jpg)](racing/detail/spire-fir-before.jpg) | [![Fir after](racing/detail/spire-fir-after.jpg)](racing/detail/spire-fir-after.jpg) |
| [![Bridge before](racing/detail/spire-bridge-before.jpg)](racing/detail/spire-bridge-before.jpg) | [![Bridge after](racing/detail/spire-bridge-after.jpg)](racing/detail/spire-bridge-after.jpg) |
| [![Pass before](racing/detail/spire-pass-before.jpg)](racing/detail/spire-pass-before.jpg) | [![Pass after](racing/detail/spire-pass-after.jpg)](racing/detail/spire-pass-after.jpg) |

## [Delta Crown · photographic references](delta-detail.md)

| Before | Revised |
|---|---|
| [![Lock before](racing/detail/delta-lock-before.jpg)](racing/detail/delta-lock-before.jpg) | [![Lock after](racing/detail/delta-lock-after.jpg)](racing/detail/delta-lock-after.jpg) |
| [![Rotor before](racing/detail/delta-rotor-before.jpg)](racing/detail/delta-rotor-before.jpg) | [![Rotor after](racing/detail/delta-rotor-after.jpg)](racing/detail/delta-rotor-after.jpg) |
| [![Island before](racing/detail/delta-island-before.jpg)](racing/detail/delta-island-before.jpg) | [![Island after](racing/detail/delta-island-after.jpg)](racing/detail/delta-island-after.jpg) |

## Rendering cost of the earlier pass

These are submissions for each inspection frame. More detailed structures add draw calls, particularly at the lock. Culling reduces terrain triangles on Spire and in Bellfort. Actual frame times also depend on pixel cost, shadows, vehicles and GPU.

| View | Draws before → after | Triangles before → after |
|---|---:|---:|
| Vale Market | 58 → 67 | 416,809 → 254,823 |
| Vale Orchard | 74 → 86 | 459,840 → 299,306 |
| Vale Keep | 47 → 54 | 483,494 → 315,720 |
| Spire Fir | 39 → 39 | 386,830 → 228,450 |
| Spire Bridge | 55 → 55 | 488,456 → 342,024 |
| Spire Pass | 56 → 56 | 462,751 → 319,871 |
| Delta Lock | 48 → 72 | 225,125 → 232,949 |
| Delta Rotor | 41 → 51 | 196,737 → 201,839 |
| Delta Island | 50 → 61 | 228,095 → 232,651 |

## Via Imperia

[Driving views](chase-review.md#from-delta-crown-to-rome) · [Architecture and landscape photographs](racing/tour/delta-sources.md) · [Monument studies](rome-monuments.md)

### Arena at 1,340 m

[![Arena arcades in raking light](racing/detail/delta-arena.jpg)](racing/detail/delta-arena.jpg)

The recessed arch returns catch the sun, as in the Colosseum exterior photograph. The dark wall behind the lower openings hides most of the internal structure. The diagonal masonry courses and bright column shafts give away the simplified materials at this distance.

### Augustus at 1,714 m

[![Marble relief above the road on the ascent](racing/detail/delta-augustus.jpg)](racing/detail/delta-augustus.jpg)

[Giacomo Brogi’s photograph of Augustus of Prima Porta, plate 4123](<https://commons.wikimedia.org/wiki/File:Brogi,_Giacomo_(1822-1881)_-_n._4123_-_Roma_-_Vaticano_-_Cesare_Augusto_-_Statua_in_marmo.jpg>) shows the raised arm, breastplate, wrapped cloak and small figure by the leg. The [relief](../public/rome/augustus.txt) preserves the gesture and the folds across the hips. Fine detail in the hand and face softens at road distance. This is a single-view interpretation with a simplified back. The pedestal and dedication are fictional. An earlier, taller figure lost its head above the chase frame as the car approached. Reducing its height to 13.5 m keeps the silhouette readable longer.

### Triumphal arch at 2,695 m

[![Three passages and golden medallions over the road](racing/detail/delta-arch.jpg)](racing/detail/delta-arch.jpg)

Compare the [Arch of Constantine](rome-monuments.md) with the gate here. Twin medallions and projecting columns survive the change in proportions. Drivers can see the turn through the widened middle opening. The four identical sunbursts have less relief and variety than the carved figures on the real arch.

In these three inspection frames, the arena used 160 draws and 328,308 triangles, Augustus 86 and 284,839, and the arch 137 and 254,516. Each count covers everything in the camera view.
