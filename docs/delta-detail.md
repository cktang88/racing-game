# Delta Crown · photographic studies

These references informed the scenery. The control stations and wind farm are fictional. The photographs remain with their original publishers.

| Reference | What to look for | In-game comparison |
| --- | --- | --- |
| [Gatún Locks](https://commons.wikimedia.org/wiki/File:Panama_Canal_Gatun_Locks.jpg) | Slim poles, narrow rails, machinery roofs and structures built at several different heights along the channel. | At 4,911 m the viewing room and lower equipment cabinet sit on opposite sides. Ribbed cladding, window dividers, railings and ladder rungs establish human scale. Closer inspection of the first render exposed five flat panes of identical colour. The revision adds mullions, varied pane tints and shading under the eaves. |
| [Maeslantkering](https://commons.wikimedia.org/wiki/File:Maeslantkering.jpg) | Open metalwork and the contrast between pale beams and dark working spaces. | Look up at the overhead truss as you enter the locks. The illuminated underside sits below a narrow maintenance deck. |
| [Millau viaduct](https://commons.wikimedia.org/wiki/File:ViaducdeMillau.jpg) | A slender deck with tall piers and separate cable fans. | On the high crossing, darker ferrules terminate the stays. In the reverse sightline from the locks, the high road at 1,400–1,700 m is more than 400 m away. Matching the pier visibility distance to that sightline prevents the deck floating after short-range trim disappears. |
| [Alpha Ventus](https://commons.wikimedia.org/wiki/File:Alpha_Ventus_Windmills.JPG) | The contrast between the turbine nacelle, shaded blade undersides and sunlit shafts. | At 3,330 m, inspect the blade roots, flanged shaft and louvres. The rotor and its striped tips stay visible past the nacelle draw range. |
| [White Cliffs of Dover](https://commons.wikimedia.org/wiki/File:White_Cliffs_of_Dover_02.JPG) | Grass over a fractured rock face, vertical fissures and shadows at the toe. | Watch the lighthouse island on the first ascent. The rock face carries the same vertical grooves through successive terraces, with an undercut and a dark tide line. Tilted branch clusters replace the evenly spaced single-plane shrubs. |
| [Eddystone lighthouse](https://commons.wikimedia.org/wiki/File:Eddystonelighthouse.jpg) | Tapered stone shaft, open gallery and a distinct lantern room. | A red stripe pattern identifies the headland from a distance. The lantern gallery has two dozen uprights and a continuous rail. |

## Repeat the close-ups

For the original tidal course, use revision `531e739`. The current `delta` identifier selects [Via Imperia](close-ups.md#via-imperia). Run `OUT=/tmp/delta-detail node scripts/course-detail.mjs delta` with Chromium installed. Inspect the lock at 4,911 m, the rotors at 3,330 m and the lighthouse approach at 520 m. These are fixed views. The exercise does not measure frame rate.

The new scenery uses the existing concrete, stone, grass and foliage maps. The interactive builder yields between batches of piers, individual islands, turbines and pairs of stations. Fine grilles, rails and shrub layers retire at shorter distances. The extended pier range costs extra draws where other parts of the loop are visible across the water.

## Second photographic review

The [independent review](photo-verdict.md) found flat window panes, blades that disappeared edge-on and a straight cliff lip in the three close-ups. Repeating those camera poses exposed the following changes.

- **Lock.** A separate layer of glass now sits in front of the operator’s desk. The radio, screens, chair backs and warm strip lights sit at different depths in the cabin. Tapered streaks run from the vent slots and concrete joints.
- **Rotor.** The old hub was a truncated cone. A rounded spinner now separates the three pitch bearings. Twelve samples around each closed blade section keep the thick root visible as the thin edge rotates into view. The red tips still read against pale clouds.
- **Lighthouse.** Gullies break up the island silhouette. Lower scrub hangs across the exposed chalk on the lip, with a lighter band of soil and turf at its edge.

At 800 × 450 the grilles and light fittings can still alias without antialiasing. These stills also leave open the question of frame rate on mobile hardware.
