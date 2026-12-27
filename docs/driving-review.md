# Turbolido driving review

**With occasional steering, boost and item use, a driver finished third or fourth against bots and spent 97–100% of the race near another car.** More frequent steering and drifting still earned an advantage. These are repeatable simulations. Human players may take longer to spot a gap or react to a bend.

## What changed

On the [first ramp build](https://github.com/cktang88/racing-game/commit/fae9f94), an accelerator-only driver spent 58.7–59.4 seconds in a single stretch alone. We moved the start of gentle steering guidance inward to 3.5 m from the centre and lengthened the draft. In the [first handling revision](https://github.com/cktang88/racing-game/commit/8afe6e8), that stretch fell to 8.9 seconds or less.

Adding axle grip, drift breakaway and reduced airborne control brought back some separation. The worst boost-only run now spent 16 seconds alone. We compared six combinations of grip and draft distance. The selected configuration keeps the slipstream open to 45 m, with 3.6 m of lateral tolerance. It preserves grip on dry roads and lets the player adjust the landing line in the air. All drivers share these rules. Bot pace limits remain fixed during the race.

## Measured outcomes

Run `node docs/driving-benchmark.mjs` to reproduce the [45 runs](driving-results.tsv). Each row below spans the three car powers, two laps and seven bots. A nearby rival is an unfinished driver within 25 m along the track, about half a second at cruising speed. A pass counts after moving from at least 2.35 m behind to 2.35 m ahead. Recapturing a place counts again.

| Inputs | Finish | Race time | Near a rival | Longest stretch alone | Passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| None | 6 | 61.9 s | 85–88% | 6.4–6.7 s | 5 |
| Accelerator only | 5–6 | 61–62 s | 90–96% | 2.6–5.1 s | 9 |
| Boost only, 1 s every 5.5 s | 5 | 59.2–59.6 s | 81–96% | 1.4–11.2 s | 4–8 |
| Occasional steering, boost and items | 3–4 | 56.3–56.4 s | 97–100% | 0.1–1.6 s | 8–11 |
| Same inputs plus accelerator and drift | 1–2 | 54.4–55.1 s | 87–97% | 0.8–3.8 s | 9–11 |
| Continuous racing-line adjustments | 1–2 | 53.3–55.0 s | 13–85% | 3.3–39.0 s | 3–10 |

The occasional steering script checks its lane and curvature 14 m ahead every 400 ms. It steers away from the edges or into sharp bends, boosts on the same timer as the boost-only test, and attempts to use an item every 1.5 seconds. The precision script reads curvature every tick and aims for the inside of each bend.

## Stress tests and remaining weaknesses

- In the 15 eight-player scripted runs, occasional steering finished fifth or sixth, with 8–9 passes. Drifting finished first to fourth. Using boost without steering finished seventh. Being close enough to pass still demands a decision.
- Holding the brake for 2.5 seconds at launch can cost up to 28.3 s of isolation. Continuously steering into a barrier finished eighth with no pickups. A stalled car gets no teleport or position bonus.
- A basic script that holds acceleration and boost and repeatedly fires won once with Pack Leader against bots. The same strategy finished fourth and fifth with the other powers. Human lobbies can play very differently.
- A driver who successfully breaks away can spend most of the race alone in front. Nobody takes a speed penalty for leading.
- [Asphalt Legends](https://asphaltlegends.com/) and [Mario Kart 8 Deluxe](https://mariokart8.nintendo.com/) informed the steering safety net. [Magical Athlete](https://www.cmyk.games/products/magical-athlete) informed powers with observable triggers. See the [simulation research](vehicle-dynamics.md) and [art references](references.md) for the other comparisons.
