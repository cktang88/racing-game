# Circuit review · before Bellfort release

See the [Delta retest](delta-balance.md) for updated handling, brake cues and the full opponent grid. The original review follows.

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

## Second grid check and Bellfort chase review

The second Delta seed changed both driver inputs and neighbouring cars. Falco still won every hunter race and four of five keyboard races. Across both seeds it took **19 of 20** wins. The added seed strengthens the case for testing a more technical Delta layout. Bellfort had four different winners and an average finish of 3m 17s. Sirena averaged 1.51 seconds behind its race winner on Bellfort, so test more seeds before deciding whether it needs a change.

| ID and seed | Mean race seconds | Mean drifts per car | Mean first-to-fifth seconds | Wins (Vespro / Falco / Sirena / Brina / Nivale) |
|---|---:|---:|---:|---|
| delta 2 | 167.11 | 52.16 | 2.76 | 1 / 9 / 0 / 0 / 0 |
| vale 1 | 196.82 | 62.80 | 1.82 | 2 / 4 / 0 / 1 / 3 |

Repeat with `JSON_RESULTS=1 node scripts/grid-check.mjs 1 delta 2` and `JSON_RESULTS=1 node scripts/grid-check.mjs 1 vale 1`. Both checks used the same five-seat rotation and controls as the first grid. All 100 entries finished.

### Bellfort chase footage

This 640×360 single-car capture predates hill optimization and the windmill reorientation in `4736b41`. Frame numbers start at zero. Each shot advances five simulation ticks per frame, with a cut between shots. Render counts describe the old capture only.

- **Gatehouse, frames 000–017, 927–1027 m.** The heraldry stays centered above the boost strip through the approach. Frames 012–014 show breaks in both dark chains against the towers. Inspect where the chain segments meet at full resolution and check their depth against the stone. Keep a continuous silhouette by extending the joints or repositioning the attachment points. The three pickups become visible near the far mouth of the arch, with the 60 board to their left. Repeat from the back of a five-car pack to check occlusion.
- **Mill approach, from frame 018, 2191 m.** The orange shoulder and yellow bypass ramp separate clearly. The sails look like a thin pole in frames 018–023. The new yaw in `4736b41` should help. Verify it from this angle in a fresh capture. A row of nearly identical pale houses on the horizon competes with the mill. Vary their rooflines and break up the row with orchard trees.
- **Mill braking zone, frames 024–027, 2221–2244 m.** The 60 and 30 boards and black chevrons stay readable as the mud pushes the driver inside. The far hillside on the right fills in noticeably between frames 025 and 027. Recheck this after the terrain change. The mill shot peaked at 571,391 submitted triangles through frame 027, versus 498,225 at the start of the gatehouse shot. These numbers do not measure live frame rate.
