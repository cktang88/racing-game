# Circuit review · before Bellfort release

**Delta needs a second balance pass.** Falco S won from every starting position with both steering methods. The field also averaged 13.1 seconds below the three-minute target. Test two slower linked corners where drivers can take different lines, with roughly 450 extra metres per lap if pace stays similar. Check alternate seeds before changing the car globally. It won only 2 of 10 races on Lido and 1 of 10 on Nami.

## Driving evidence

Run `JSON_RESULTS=1 node scripts/grid-check.mjs 1 delta 1` for each track ID below. Sport rules, factory power, no AI opponents. Each of five models takes each grid slot once under each of two scripted drivers (hunter and keys). All 250 entries finished. These results use one seed and measure scripted competition, so they cannot predict a human win rate.

| ID | Mean race seconds | Mean drifts per car | Mean first-to-fifth seconds | Wins (Vespro / Falco / Sirena / Brina / Nivale) |
|---|---:|---:|---:|---|
| lido | 187.34 | 52.46 | 2.32 | 4 / 2 / 1 / 0 / 3 |
| caldera | 188.60 | 43.84 | 2.40 | 1 / 3 / 2 / 3 / 1 |
| nami | 209.52 | 53.96 | 1.75 | 3 / 1 / 3 / 2 / 1 |
| spire | 194.53 | 61.06 | 2.51 | 1 / 5 / 1 / 3 / 0 |
| delta | 166.90 | 52.82 | 2.75 | 0 / 10 / 0 / 0 / 0 |

## Rear-camera review

Each detail is a 2× enlargement from the linked in-engine circuit card. Static images can reveal occlusion and colour conflicts. They cannot establish frame pacing or how early a hazard becomes visible in motion.

### [Delta](../public/circuits/delta.webp) · bridge continuity

![Delta deck and rail detail](racing/judge-delta-detail.jpg)

A strip of pennants and thin rails define the turn against pale clouds. Carry a dark fascia under the bridge edge so drivers can read the radius farther ahead. The cobblestones on this turbine service bridge feel out of place. Reserve them for the town and put expansion joints across the deck.

### [Spire](../public/circuits/spire.webp) · skyline

![Volcanic plume over the mountain backdrop](racing/judge-spire-detail.jpg)

The bridge makes a strong red frame, but the Caldera smoke plume and warm rock behind the icy peaks pull attention away from it. Separate panorama selection from road material reuse in the sky loader. Keep the snow silhouettes distinct against the sky.

### [Lido](../public/circuits/lido.webp) · pack visibility

![Several cars blocking parts of the launch ramp](racing/judge-lido-detail.jpg)

The ramp stripes and turn boards share the same yellow. Two cars already hide both lower corners. Mount paired vertical launch markers above car height and keep the sideways chevrons for turning. Check recognition from fifth on the grid.

### [Nami](../public/circuits/nami.webp) · road lighting

![Cyan arrow boards and illuminated roadway](racing/judge-nami-detail.jpg)

The turquoise boards stand out cleanly against amber façades. The cyan strip under the rival blends with the reflections. Add a narrow dark outline around the strip and verify that players can still distinguish the action lane in spray.

### [Caldera](../public/circuits/caldera.webp) · cliff geometry

![Sharp triangular cliff profile](racing/judge-caldera-detail.jpg)

The upper-left rock ends in a flat triangular blade. Break the long top edge with ledges and layer smaller slabs across the lower face. Preserve the clean sky gap near the direction boards.
