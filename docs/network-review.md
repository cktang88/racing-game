# Multiplayer review

## Reproduced failures

| Scenario | Earlier build | Revised behavior |
| --- | --- | --- |
| A phone changes networks before TCP closes the old connection | A second local WebSocket carrying the correct private token received “Seat unavailable” while the first connection was paused. | A valid token can replace the old transport in its existing slot. The server closes the stale socket and discards its held inputs. The room count, driver ID and host order survive the swap. |
| A stalled connection delivers old steering and item commands together | A brake command more than three seconds old became active when received. | Controls can include the latest server tick observed by the client. The server rejects future, regressing and expired timestamps. Transit time counts toward the 1.5 s held-control timeout. |
| A host stops responding in the lobby | A silent host could occupy the first slot for nearly 30 seconds. The other drivers could see available seats that were still reserved. | A check every 2.5 seconds allows one delayed reply. Two consecutive unanswered probes normally detect a missing host in 5–7.5 seconds. The next connected driver gains hosting rights, and the lobby reports how many disconnected seats are reserved. |
| A driver leaves after crossing the line | A completed human finish could gain an AI badge. | Only unfinished cars switch to AI when a driver leaves the heat. |
| A guest falls behind the snapshot stream | The server could queue 64 KiB of updates in its WebSocket send buffer before skipping replaceable snapshots. | The queue threshold is 16 KiB per guest. Grids, host changes and results still go through. |
| Drivers request different circuits | Matchmaking accepted any open room. | A quick race matches drivers who selected the same circuit. A private host can change tracks while the lobby is open. An invitation always uses the host's choice. |
| A driver backs out during reconnection and rejoins immediately | The old seat was still reserved. Starting the race put two copies of the same guest on the grid. | The fresh connection surrenders its abandoned reservation before asking for a seat. The private ticket and the admission number distinguish an abandoned seat from a new join that already succeeded. |
| An uplink stall releases several seconds of controller movement | A five-second pause triggered close code 1008 and transferred the host role. | After an observed stall, the server discards a bounded number of already expired inputs against unused capacity from the gap. Live traffic remains limited to 120 messages per second. |
| A ping reply takes longer than the probe interval | With 925 ms of delay each way, the client continued reporting a 31 ms round trip. | The client recognizes replies to the three most recent outstanding probes. Delayed replies can raise the slow-connection warning. |
| The same people run repeated heats | Each player always got the same lane, even when a particular slot consistently won with identical inputs. | Human starting slots rotate one position each rematch with the same roster. Lobby ownership, driver identity and fixed AI grid positions stay independent of the rotation. |

## Recovery and timing

The browser keeps a private ticket in memory. Only one transport owns a seat at a time. The replacement receives a fresh ticket, the complete grid and the latest authoritative state. If the original connection has already closed, the room keeps a 12-second reservation from the moment the server detected the loss. AI drives until the owner returns. Reloading the tab discards the ticket. Server restarts discard all rooms.

A delivered leave releases the seat. A socket can look open even after a phone has changed networks. Back and a new Join can both be in flight. On reconnect, the browser first retires earlier admissions using its private ticket and the new admission number. That also closes an obsolete half-open socket before a delayed write can create a duplicate seat. The server protects the requested admission if that join already succeeded. The browser tries its possible resume tickets before retrying an unconfirmed admission. It never retries a confirmed lobby or race as a new join.

A ticket without an admission number can release a disconnected reservation only. The server ignores unknown tickets and surrender requests from attached clients. A tab that never reconnects leaves its seat to expire. On intentional shutdown the client stops polling and allows the socket to drain before terminating its network worker.

The room server accepts controls without a tick on the first grid. Such controls expire based on arrival time. Echoing the integer tick of the latest state enables delayed-command rejection. A stalled sender can still experience a pause, particularly when its OS or network proxy has queued older data outside the WebSocket send buffer.

## Individual results

Set `receipts: true` on `create`, `quick` or `join` to receive a private `receipt` after the server settles all crossings on a tick. The receipt precedes the next snapshot or classification. An unfinished driver receives one at the room deadline with `finish: null`. The packet includes the race ID, circuit and the driver's official ID, rank, finish time, counters and `assisted` flag. Other seats continue seeing the shared classification.

Each seat retains its latest receipt until the next result, voluntary departure or reservation expiry. On recovery the server sends it immediately after `restored` and before the lobby or grid. A client can receive the same result after a rematch has begun. Match by race ID and circuit, and count each race only once.

A stand-in must drive at least one live physics tick to mark a human car as assisted. The flag survives a return to human control and appears on that heat's full grid and results. Countdown, buffer handoff between ticks and disconnecting after a finish leave a clean drive intact.

## The final lap

The online room runs for at most six minutes from green. When the winner crosses, drivers who have reached the last lap and a half have up to 60 seconds to finish. The server allows at most 15 seconds from the flag when every remaining driver is further back or has spent 12 seconds below 8 m/s. The deadline can shorten as people finish or stop. A disconnected driver's seat counts until the reservation lapses. The room ends once all human seats have finished. Solo lets the player keep driving.

Run `RACE_SOAK=1 node --test test/network.test.js` to include the multi-minute room test. It covers eight clients, delayed inputs, missed snapshots, two reconnects, a non-finisher and the next grid. The smaller tests cross the thresholds around the flag and cover reserved seats and brakes.

## Checks

Run from the repository root with dependencies installed.

```sh
node --test test/network.test.js test/connection.test.js test/worker.test.js
npm run test:network
npm run test:network -- --isolated
RACE_SOAK=1 node --test test/network.test.js
```

- The fast tests use real loopback sockets. Selected checks advance the server clock or set a short heartbeat. The send-buffer check substitutes a reported queue depth of 32 KiB for one receiver, then releases it to confirm that it receives a fresh snapshot and the same results as the host.
- A local TCP relay exercised eight drivers at 0–650 ms of added round-trip latency. All eight could brake and stay connected. During a four-second pause in one UI, a single replaceable frame waited on that thread. A separate browser run drove two eight-player rooms through the production network worker. All connections closed without leaving a reservation.
- An eight-client timing run observed 1,600 intervals, a 50.0 ms mean, a 57.2 ms 95th percentile and a 60.3 ms 99th percentile. The longest gap was 62.2 ms. Payloads averaged 66.3 kB/s per driver in that build. See the [previous timing runs](validation.md) for variability.
- The optional full race delays controls by 10–115 ms, discards every fourth state at one guest, replaces a half-open host transport and reconnects a second guest after an abrupt disconnect. One driver holds the brake to exercise the finish deadline. On the five-lap layouts, the winner crossed at 250.23 s and the clock stopped at 280.35 s. The guest ignored 1,416 snapshots. All eight recipients agreed on the complete results and returned to a fresh grid in the original room.

These tests exercise a single process on one host. Discarding snapshots at a client tests gameplay recovery. Actual WebSocket transport uses TCP, which retransmits lost packets and can delay later updates behind an earlier loss. Results on a busy remote host, cellular handoffs and cross-region latency still need field testing.

### Distinguishing sender and receiver stalls

The default timing command runs the room and clients on one event loop. With `--isolated`, the eight clients use a separate Node worker in the same process. Both modes check the green light and every third tick through 200 intervals. Add `LEGACY=1` to sample the older named-field payloads.

The first four lines cover all clients, including JSON parsing and the occasional control send. In isolated mode, the extra lines measure the server event loop and one matched socket pair. The longest gap on that socket equals the sender interval plus the change in delivery delay. Sender timestamps are taken just before `ws.send` and client timestamps at the start of the message callback. Inspect both because the longest intervals at the sender and receiver can occur on different ticks. The tap parses one outgoing packet per snapshot and adds a little overhead. Both event loop monitors also include connection setup and countdown, outside the interval sample.

Run `node scripts/network.mjs --isolated --rooms 6 --probes` to drive six full grids across the three courses. The local harness accepts one through eight rooms. All receivers share one client loop, so they can also stall each other. Sender intervals cover a single observed socket. The CPU counter, poll idle time and write timestamp are now sampled together before its send. The OS accounts CPU in coarse increments, so CPU and idle time need not sum exactly to the interval.

The optional probes time a checksum of the same 128 KiB buffer every 17 ms on each thread. They report median duration after green, the longest operation overlapping the worst sender interval and the duration of server garbage collection inside it. The probes add work and can miss a pause while their timer waits. Slow checks on both loops indicate a wider slowdown. They cannot identify the cause or isolate simulation cost. Omit `--probes` for a clean pacing sample.

## Same start and same response at any ping

The server treats the host like every other driver. The start still favoured whoever had the lowest ping, often the host. The browser waited for the first green packet before showing GO, so a driver at 200 ms saw it about 107 ms late and then lost another 100 ms sending the launch. Our own car was also drawn at the server's present time, before the latest controls had arrived there.

The forecast now runs ahead by the measured uplink delay and replays every control since the snapshot. The picture shows the moment at which a control pressed now reaches the server. The server keeps full authority and its next snapshot corrects the pose. GO uses the same timeline, so launching on it reaches the server at green for every ping. A countdown packet more than 80 ms overdue holds the lights at red.

| Round trip | GO relative to server green | Steering response shown 200 ms after a press |
| --- | ---: | ---: |
| 60 ms | +40 → −26 ms | 75% → 102% |
| 100 ms | +57 → −43 ms | 62% → 105% |
| 200 ms | +107 → −93 ms | 41% → 115% |
| 300 ms | +157 → −143 ms | 41% → 120% |

100% is the movement of a car with no network delay. These come from a deterministic model of one car on Spire with steady delays, not from field measurements. Other drivers are forecast further ahead at a high ping, so an unexpected brake or swerve by a rival needs a slightly larger correction. One-way delay is capped at 150 ms.

Loading also left slow computers behind. The room now waits up to 30 seconds for each driver to draw the grid, up from 15. A hidden tab reports ready at once so it cannot hold up the others.

This is the approach used by [Rocket League](https://www.gdcvault.com/play/1024972/) and other physics games, where every car is predicted ahead of the server. WebSocket runs over TCP, so a lost packet still delays the ones behind it. [WebTransport](https://developer.mozilla.org/docs/Web/API/WebTransport_API) datagrams would avoid that, but need a server with HTTP/3 and a WebSocket fallback.

## Motion between server updates

The older measurements in this and the following sections predate the change above.


The [client forecast](../client/prediction.js) advances the eight cars together from each 20 Hz frame using the 60 Hz traction, ramp, rail, traffic and obstacle solvers. Only the local driver has known live controls. Other cars continue with their last steering, brake, slide and boost state. A filtered tick offset compensates for network jitter and includes the worker queue delay. The prediction stops after 180 ms without a fresh frame. No forecast changes server rankings, consumes a pickup, resolves weapon damage or adds to a record.

A repeatable simulation sampled one two-lap Sport race per circuit, one scripted human slot and seven bots, at 60 Hz. The old and new predictors received the same millimetre-rounded independent snapshots. This checks downstream presentation. It does not measure real internet round trips, player response time or server throughput. At each setting the three runs included 33,444 observations of unfinished rivals within 65 m of race progress, after the first second.

| Modelled round trip | Mean horizontal error | Mean height error during jumps | Backwards steps |
| --- | ---: | ---: | ---: |
| 0 ms | 5.4 → 3.0 cm | 9.2 → 0.1 cm | 0 → 0 |
| 66 ms | 10.1 → 7.7 cm | 26.8 → 0.6 cm | 0 → 0 |
| 120 ms, ±36 ms jitter, 12.5% skips | 84.3 → 45.5 cm | 46.7 → 4.0 cm | 385 → 0 |
| 200 ms, ±53 ms jitter, 15% skips | 221.1 → 72.1 cm | 68.5 → 8.8 cm | 861 → 3 |

The jitter cases also added 0–12 or 0–16 ms of main thread queuing. Delays were rounded to the nearest tick and messages remained in order. Skips mean intentionally omitted state updates. Height is measured above road grade on ticks when either adjacent frame has a raised car in the simulation or forecast. A backwards step is any decrease in displayed race progress. A large mismatch or a change of road can still force an immediate correction. The [unit tests](../test/prediction.test.js) cover a delayed countdown, a hop, a ramp, each fork, an impact, a braking rival, a six-second network interruption and recovery.

## Five-lap build and room clock

On December 28 the local eight-driver probe collected all 1,600 intervals in each of six runs. In the first three without our graphics jobs, the longest gaps were 115.4, 406.3 and 160.0 ms. Three more with a diagnostic timer reached 135.1, 61.8 and 91.5 ms. The earlier 412.3 ms gap under rendering load therefore cannot be attributed solely to those jobs. None of these loopback timings measures a home network.

The [deadline timer comparison](room-clock.md) uses a separate series with sender timestamps. It improved normal pacing. A repeat in this checkout with the revised timer showed 50.0 ms mean, 55.0 ms p95, 145.4 ms p99, 199.2 ms maximum and 38.1 kB/s per driver. A single capped server tick cannot prevent a late wake-up on its host or at a client.

## Predicting changes of direction

Holding the newest steering angle, brake or boost for the whole forecast let a single press rewrite up to 180 ms of prior travel. With a 120 ms round trip, an example Sirena R could jump to 90% steering on its first frame. Replaying sampled driver controls over that window starts with 32%, the same response as one local simulation tick. The newest input takes effect on the final forecast step. Earlier steps use the driver's recent controls, accounting for up to half the measured round trip. The server still applies controls as they arrive, resolves hits, records finish times and assigns ranks.

A deterministic replay used each of the three tracks, Vespro GT, Sirena R and Brina RS, and two control scripts. The scripts used either digital steering or continuous analog steering, plus drift, boost and brake. Each 32-second run included one driver and seven Sport rivals. Both forecasts received the same snapshots. The test sampled 34,002 rendered frames per condition at 60 Hz. The speed and yaw columns give the 99th percentile of absolute changes from one frame to the next. They include genuine impacts and other correct changes in motion.

| Modelled round trip | Mean driver position error | Speed change (km/h) | Yaw change |
| --- | ---: | ---: | ---: |
| 0 ms | 2.3 → 2.3 cm | 6.18 → 4.37 | 2.24° → 2.23° |
| 66 ms | 4.6 → 2.7 cm | 11.20 → 4.92 | 3.25° → 2.21° |
| 120 ms, ±36 ms, 12.5% skipped updates | 47.5 → 38.4 cm | 20.83 → 7.20 | 6.61° → 2.38° |
| 200 ms, ±53 ms, 15% skipped updates | 90.5 → 69.5 cm | 24.10 → 9.58 | 8.76° → 2.85° |

The last two cases included up to 12 or 16 ms of UI queuing. Uplink jitter was 75% of the listed downlink jitter. The test used ordered messages and a fixed nominal RTT estimate. It isolates the forecast from actual browser performance and internet conditions. Large corrections still happen after long stalls or route changes. The clock and start signal wait for a nonnegative server tick, and the visible timer holds up to 100 ms beyond the last snapshot.

In the 120 ms and 200 ms cases, the local car appeared out of order relative to the simulation in 240 → 157 and 326 → 205 frames respectively. The test compares the rendered car's position among all eight vehicles with the simulation at the same instant. The on-screen rank still comes from the most recent server update and may briefly trail a visible pass. A late crash correction under three metres now coasts from the last visible pose when both positions are on the same road.

A deliberately lopsided 220 ms link, with 72.5% of transmission time on the uplink, left over two metres of mean position error. A forecast based on half the round trip cannot reliably recover asymmetric delays. Very late packets can still freeze the field until the next snapshot.

## Recovering after a sender pause

If the host stalls, it advances at most 150 ms in a burst and resumes its 60 Hz schedule. The browser can get the first old snapshot one paint before the newest one. Two things made that visible. The clock filter took many snapshots to adapt to a change in the server schedule, and applying a late sample could send the forecast backwards. The client now resets its offset estimate when it moves by more than 90 ms and prevents that estimate from rewinding forecast time. It restores the normal prediction lead over a few paints after a gap. The last received packet still applies immediately. Cars within nine stations of the driver, a position change, damage, Shiftgate, a finish or a long UI stall bypass the extra easing. The forecast still stops at 180 ms.

Run `node scripts/stall-replay.mjs /path/to/4912917 .` with both checkouts available. Each predictor receives the same independent v2 packets. This deterministic test steps the full engine, the packet encoder and decoder, and the chase camera. It measures camera motion in world coordinates without drawing any pixels or making real connections.

The first set of 175 simulated sender stalls spans all circuits, eight driving scenarios, 10–320 ms round trips and 180–400 ms gaps between arrivals. For each case, take the largest camera displacement between paints, then average these maxima. A rewind is a step backwards by more than 5 cm. A hold is a paint with at most 1 mm of forward travel while the car is moving faster than 20 m/s. The hold column averages total time at those paints per case, including any rewinds.

| Paint rate | Cases | Peak camera step (m) | Hold (ms) | Rewinds |
| --- | ---: | ---: | ---: | ---: |
| 30 Hz | 56 | 7.59 → 5.00 | 166.1 → 150.0 | 10 → 0 |
| 60 Hz | 59 | 5.69 → 3.08 | 155.4 → 124.6 | 7 → 0 |
| 120 Hz | 60 | 5.77 → 1.97 | 263.9 → 139.4 | 13 → 0 |
| All | 175 | 6.33 → 3.31 | 196.0 → 137.8 | 30 → 0 |

The second set of 256 cases varied paint times. Sender stalls with a direct update (`sender`) gave 9.58 → 4.15 m. When the old packet was visible first (`ack`), the same metric was 5.96 → 4.34 m. A downstream stall leaves the host racing while the browser waits. Those corrections can still be large. The measurement was 10.79 → 10.36 m with a direct update (`wire`) and 13.50 → 11.34 m with the older frame first (`burst`). Across this second set, rewinds fell from 33 to zero. Long gaps can still freeze the client.

The cost of easing the recovery is a little more lag in the displayed pose. A separate replay of keyboard and analog steering with three models on all three courses used 34,002 paints per setting. At 120 ms round trip, ±36 ms jitter and 12.5% omitted updates, the mean driver error was 36.74 → 37.14 cm. At 200 ms, ±53 ms and 15% omitted updates it was 73.80 → 76.45 cm. The number of paints where the driver's visible order disagreed with the live simulation stayed at 123 and 235 respectively. Finish times and ranks remain authoritative.
