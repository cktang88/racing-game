# Reading an overtake

Full-throttle passes used to be hardest to read from the rear camera. At 15 m/s of closing speed, Turbolido’s six-metre orange proximity indicator could give 400 ms of notice. It excluded a car centred behind the driver, jumping over a lane, phasing or using a different road. The renderer culls a rival more than 5.2 m behind and suppresses cars that would block the camera. A name above a car first becomes eligible once the car is a metre ahead.

## What to watch

- The strip under your position shows **Lead** to second place, **Ahead** to the driver in the next place, or **Rear** for an approaching challenger. Distances are rounded metres of progress around the circuit. A driver on a shorter branch can gain ground at the same wheel speed.
- The paint swatch belongs to the named car. The arrow points to its side. An amber slant beside the player signals an approach. The bright horizontal mark means a car is close enough to share the same section of road.
- **Cut** and **Main** distinguish separate roads. **Boost**, **Draft**, and **Jump** use the actual state of the car while nearby. They describe what the rival is doing at that moment. A boost that ended before a pass can still have helped.
- A newly lost place immediately switches to **Ahead** for about 0.58 seconds. The other side cues stay live. On very short screens an incoming attack gets priority. A pending connection notice also takes precedence.

In a replay on Nami before the driving changes, the player led by 12 m at 28.70 seconds. A car further back accelerated through Container Row. At 30.45 seconds the player was ahead of Keys by 3 m, though Keys was outside the picture on the right. The strip showed **Lead 3 m · Keys · Cut** before the swap, then **Ahead <1 m · Keys · Cut** at 30.70 seconds. It was possible to lose the lead without ever seeing a rival in the original forward view.

## Matched comparisons

The same recorded inputs drove 36 Sport races on revision `f4172c7`, with three circuits, three cars and four control patterns ranging from mostly throttle to precise steering and drifting. There were 182 completed passes against the player after the launch. For 143 of them, the closing rate averaged over 10 m/s in the half-second before the crossing. A completed pass required the challenger to go from at least 2.35 m behind to at least 2.35 m ahead. The table counts instances with **less than 250 ms of potential warning** for those 143 fast passes.

| View | Rival projection or original lamp | Plus named interval | Plus approach arrows |
| --- | ---: | ---: | ---: |
| Desktop 1280 × 720 | 40 | 8 | 0 |
| Portrait 390 × 844 | 44 | 8 | 0 |

The check searched the preceding two seconds for at least two projected body samples inside the picture or a cue from that specific challenger. The chase-camera exclusion and draw-distance rules were active. A shared side indicator can describe several rivals at once. Scenery occlusion, attention, screen glare and actual reaction times were outside this check. The results measure availability, and cannot guarantee the driver noticed the cue.

Six more races used eight scripted drivers, 20 Hz compact snapshots and 60 Hz presentation. The delayed cases included up to 17 ms of arrival jitter and 4.5% simulated packet loss. A new packet must replace an out-of-order competitor even when the player’s own place is unchanged. Across 56,087 measured frames no confirmed **Lead** or **Ahead** label named the wrong next place in the latest received order. At 160 ms round-trip latency, median gap error against the live simulation was 0.39 m and the 95th percentile was 1.75 m. A late packet can still delay the official change of place while a client sees predicted motion.

## Visual references

- [Gran Turismo 7 race display](https://www.gran-turismo.com/us/gt7/manual/race/02) and [multifunction display](https://www.gran-turismo.com/us/gt7/manual/race/04) show how race order, local radar and course position answer different questions. In Turbolido the interval belongs with the position counter and only a directional cue sits next to the car.
- [The Crew Motorfest night chase](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2698940/404d4a443efc6ff31eab3902e932f836ee83ec94/ss_404d4a443efc6ff31eab3902e932f836ee83ec94.600x338.jpg) has a clear gap between the central car, the lower dials and the right-hand rival. A wide chase view can show a passing car before a narrow screen can.
- [Sonic Racing CrossWorlds](https://store.steampowered.com/app/2486820/) uses large position lettering amid bright action and several side panels. The review kept our position number dominant and the next-place detail immediately below.
- [Screamer](https://store.steampowered.com/app/2814990/), [Forza Motorsport](https://store.steampowered.com/app/2440510/) and [F1 25](https://store.steampowered.com/app/3059520/) supplied comparisons of wet-road light clutter, occlusion in a dense pack and wheel overlap. Publisher images remain external references.
