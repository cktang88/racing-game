# Racing lines and obstacle clearance

The authority advances a single car for one short section at a time. Each section starts with the same tank level and a clean set of props. The five cars run with factory powers. Speeds at entry are 47, 55, 65, 77 and 84 m/s. At 65 m/s or faster the driver holds boost. The 60 Hz controller aims at a particular lane using the current position and a tenth of a second of lateral velocity.

Run the targeted regressions with `node --test test/line-choice.test.js test/route-edges.test.js`. Run the full sweep with `node scripts/lane-probe.mjs > lanes.jsonl`, or supply track IDs as arguments. Each line is one group of trials. Sum the `n` and `hard` columns across rows to count starts and starts with a severe impact. The `hits` column counts individual severe impact events by source and nearest metre. A severe impact is the same impact of strength 0.6 or greater that starts the game's crash response. A scrape can slow the car without starting that response.

## How to read the six groups

| Group | Driver action | Cases | Severe impacts by run |
| --- | --- | ---: | ---: |
| Direct | Coast in from 12.5 m before a ramp lip, then choose one of four steering targets | 13,000 | 0 |
| Runup | Line up 52 m before the lip, then release steering, hold the lane, return to center or aim at a pad | 13,000 | 0 |
| Fork | Choose a road after the ramp and steer for the split | 1,750 | 0 |
| Flat | Hold one of five lane centers through the approach or try seven positions with steering released | 14,300 | 228 |
| Link | Attempt to connect pairs of features within 165 m, even across the entire road | 29,550 | 428 |
| Merge | Leave either road on five steering plans, including a deliberate early crossing into the divider | 6,750 | 286 |
| Total | Across all three tracks | 78,350 | 942 |

All 942 severe contacts in this pass involved a rail. None involved a tire stack, cone, barrel or breakable board. Across the three groups aimed at ramps, 25,586 of 27,750 attempts launched. An offset can miss the deck, a car can brush a rail, and a driver can fail to reach the intended reward without a crash. The links include implausible transitions to expose those limits. For example, targeting the rightmost item at 859 m after the left jump at 746 m on Caldera reached it in 6 of 75 attempts. Both other choices worked in 75 of 75 each.

The flat trials include starts next to a taper. In 198 of the 228 severe flat contacts the test started on the far left of Costa Lido at 1,186 m, in the narrowing approach to the Marina Cut rejoin. All 286 severe merge contacts came from steering across an active divider. The four other merge policies, including steering release and following the taper, had no severe contact. Opponents, packet loss and missed button presses are outside this isolated test.

## Caldera opening

The left pickup offers High Jump, the centre lane a Mine and the right lane a Bolt. From the row at 94 m all three lines can reach the ramp at 144 m. Keeping left instead lets the car catch the boost strip at 194 m. At 206 m the barrel sits on the far shoulder. Straight steering from the left pickup no longer sends a car into the barrel.

| Line through the opening | Successful trials |
| --- | ---: |
| Launch from any of the three lanes, clear the sand, avoid contact | 225 of 225 |
| Aim for the second strip from the left or middle, stay on the ground | 150 of 150 |
| Stay left and track one of six lines through and beyond the strip | 150 of 150 |

## Changes that removed bad landings

| Track | Earlier layout | Revised layout | Aimed jumps collecting their target item |
| --- | --- | --- | ---: |
| Costa Lido | 2,575 m | 2,596 m | 90 to 225 of 225 |
| Caldera Run | 2,290 m | 2,306 m | 143 to 225 of 225 |
| Nami Crossing | 630 m | 650 m | 104 to 225 of 225 |
| Nami Crossing | 2,581 m | 2,650 m | 127 to 225 of 225 |

Each comparison aims for all three pickup lanes from the preceding ramp, with three starting offsets, five speeds and five cars. The extra runout lets fast cars land before the pickup and cross the road under control. The lane choice still matters. At the Caldera thermal fields a driver can either leap from the left at 1,806 m or hold the right lane to the pad at 1,858 m. The salt approach uses the same choice at 746 m and 812 m. The two lanes were tested separately under sustained boost and drift.

The old inside tire at the 1,010 m merge on Caldera caused 45 severe contacts on the Eagle Ridge approach. With the stack on the right, 125 of 125 attempts took the upper route cleanly and 125 of 125 held the main deck cleanly. Moving the Nami tire at 330 m to the opposite side at 304 m cleared all 420 previously severe contacts in 450 attempts to connect the preceding pads or items to the strip at 371 m.

## Geometry guard

The geometry tests project both detail levels of each stationary obstacle back into the curve at its true longitudinal position, including the rest yaw of cones and barrels. That covers 91 obstacles and 511,509 vertices. Both road boundaries are checked at 10 cm stations through all nine junctions. The endpoints use the exact tangent of the main deck. A centered finite difference there had left longitudinal offsets of up to 7.3 mm at the inner curb. The raised crash cushion is measured separately on both roads. Its nearest edge has over 42 cm of lateral clearance. The gravel check includes the outer translucent border beyond the physical strip.

The sweep logs and targeted tests use the same functions in [the lane probe](../scripts/lane-probe.mjs). [Line tests](../test/line-choice.test.js) guard the repeatable racing lines. [Boundary tests](../test/route-edges.test.js) compare the client geometry with [the shared course](../shared/course.js) and [the track splines](../shared/track.js). Results describe the station layout in this review and can change with later tuning.
