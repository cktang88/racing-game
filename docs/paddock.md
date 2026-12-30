# Paddock and circuit photography

The first screen uses the parked race build, complete with the selected kit, paint and power. The venue behind it is live. The smaller destination photos are baked locally from this renderer so changing circuits in the picker does not require reloading a racetrack. All type, artwork, car models and photographs in these menus come from the project.

## Studies

The publisher galleries in the [visual index](modern-refs.json) use the shot IDs below. The links here point to source material for study. Third-party screenshots stay out of the build.

| Source | Specific feature | Applied check |
| --- | --- | --- |
| [Forza Horizon 5 online screen][online] in the [official cross-play guide][cross] | The large driving photograph gives the mode a subject. The focused destination has a visible white edge in addition to its color. | Keep the circuit and car in each image, mark the selected track by name and edge and keep keyboard focus independent of selection. |
| [Forza Horizon 6 accessibility support][access] | Menu size, difficulty, proximity cues, controller options and color vision are separate concerns. | Pair selected colors with explicit labels or shapes. Keep profile and settings above the mode panel. Make all four named difficulties and the rival guide reachable from Single player. |
| [Asphalt Legends][asphalt], shots 1815780-03, 04 and 06 | The rear quarter catches warm side light in the desert shot. A low group portrait separates three car bodies against the sky. In the drift image, the leading car and tilted horizon share a diagonal. | Inspect the rear shoulder at full menu size. Shoot rivals at different distances. Limit roll on the destination images so the cars still read when cropped to a phone. |
| [The Crew Motorfest][motor], shots 2698940-09 and 10 | A bright wet road reflects the skyline. A close car against the vanishing point makes a gap feel tight. | Give each destination one recognizable feature. Keep the reflections below the cars in Nami and frame the two rival cars on opposite sides of the Caldera ramp. |
| [Asphalt private lobbies][private], [unlimited rematches][fuel] and [joining a multiplayer race][multi] | Matching an open field and getting friends onto the same grid are distinct tasks. | Name the public option Quick race. Put creating and joining a private room together, with one control to copy the invitation. |
| [Top-menu access][top] and [event-list focus][events] | Drivers can lose navigation when controls in the top row move or a list scrolls to the beginning unexpectedly. | Test moving from the setup bar to every tool on a pad. Keep Start race clear of all driver names and move focus back to the model switch when its button is replaced. |

[online]: https://support.forza.net/hc/article_attachments/40609248148627
[cross]: https://support.forza.net/hc/en-us/articles/40597413296147-How-to-Enable-Cross-Play-with-Friends-on-Forza-Horizon-5
[access]: https://support.forza.net/hc/en-us/articles/51644264237075-Forza-Horizon-6-Accessibility-Support
[asphalt]: https://store.steampowered.com/app/1815780/
[motor]: https://store.steampowered.com/app/2698940/
[private]: https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/3960-what-are-private-lobbies/
[fuel]: https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/3961-do-private-lobbies-use-tickets-or-fuel-1721301296/
[multi]: https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/628-how-do-i-join-a-multiplayer-race/
[top]: https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/4964-i-can-t-access-the-top-menu-garage-player-info-etc-anymore-what-happened-1753720347/
[events]: https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/5853-why-can-t-i-scroll-through-the-time-limited-events-menu-the-events-are-getting-scrolled-at-the-beginning-of-the-list/

## Reproduce

Run `node scripts/bake-circuits.mjs` with the project dependencies and Chromium installed. The optional `CHROMIUM` environment variable overrides the executable. Supply one or more track IDs, such as `nami`, to reshoot individual tracks. To write a comparison copy set `DEST=artifacts/circuit-trials`. The script uses an offscreen 1296 × 965 WebGL render and a high-quality 864 × 643 downsample, with the real game models, track geometry, paint lighting, sun shadows and post-processing. Each camera and each car placement is specified in metres along the route, lateral offset and height. The small route traces come from the playable spline and its three shortcuts.

Use `node scripts/bake-circuits.mjs --grid` to photograph the [loading screen](../public/starting-grid.webp). The camera sits at 1,248 m on Lido. The flying boat crosses above the lead car, so both stay within the crop on a portrait phone. The 1,280 × 720 image is downsampled from 1,920 × 1,080. For the garage power cards run `node scripts/bake-circuits.mjs --powers`.

| Costa Lido | Caldera Run | Nami Crossing |
| --- | --- | --- |
| ![A flying boat lifts off beyond the low limestone wall](../public/circuits/lido.webp) | ![An eruption at the red arch as three rivals take the crossing](../public/circuits/caldera.webp) | ![Three rivals brake into the wet corner under the carp sign](../public/circuits/nami.webp) |

| Spire Pass | Via Imperia | Bellfort Vale |
| --- | --- | --- |
| ![A formation flies under the cables at sunset](../public/circuits/spire.webp) | ![Sand and timber in the circus](../public/circuits/delta.webp) | ![Three cars approach the burning gate](../public/circuits/vale.webp) |

The home camera in [paddock-camera.js](../client/paddock-camera.js) reuses the cached garage outline. It fits the actual car silhouette into the space between the menu and setup controls, then applies the parked car's world rotation and translation. The camera settles after a short opening move, then refines the stationary shot. Reduced motion skips the move. [The projection test](../test/paddock.test.js) checks every car, chassis and aero combination, three phases of the move, all venues and seven viewports.

Run `CAPTURE_MENUS=320,390,568,1280 npm run test:menus` for representative layouts using the actual game fonts and CSS. These diagnostic captures omit the renderer. Compare the full game separately. Test a raised car with the sky wing and a hover car with fins. A successful layout keeps the spoiler off the wordmark, every wheel above the setup strip, and all three mode buttons outside the bodywork.

## Finish and championship

Race results reserve the middle of the frame for the live car. The classification shows all eight drivers. The player sees a single personal highlight based on official finish times, lap splits or the counters in the results packet. The [selection logic](../client/race-highlights.js) calculates displayed gaps from the rounded times on the board and only claims an outright fastest lap or most passes when the driver leads the field alone. The calculations have no effect on rank or scoring.

The three winged wheel trophies use original geometry built from swept blades, a polished seven-spoke rim and a checkered base. Run `node scripts/bake-awards.mjs` to photograph them using the garage light probe. Each finish requests only the displayed award. The overall standings use the gold trophy for the champion and name the winner with the final points total.

The responsive checks in `npm run test:menus` cover a series win, an online guest on the podium, a completed championship, the full lobby and the route from the initial controller selection to each available choice. The time and score cases are covered by `node --test test/race-highlights.test.js test/solo.test.js test/records.test.js`. Use `npm run test:solo` and `npm run test:browser` with the local production server running for actual finishes, series progression and rematches.
