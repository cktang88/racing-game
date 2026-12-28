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
| A driver backs out during reconnection and rejoins immediately | The old seat was still reserved. Starting the race put two copies of the same guest on the grid. | The fresh connection surrenders its abandoned reservation before asking for a seat. Only a disconnected driver's matching ticket is accepted. |
| An uplink stall releases several seconds of controller movement | A five-second pause triggered close code 1008 and transferred the host role. | After an observed stall, the server discards a bounded number of already expired inputs against unused capacity from the gap. Live traffic remains limited to 120 messages per second. |
| A ping reply takes longer than the probe interval | With 925 ms of delay each way, the client continued reporting a 31 ms round trip. | The client recognizes replies to the three most recent outstanding probes. Delayed replies can raise the slow-connection warning. |
| The same people run repeated heats | Each player always got the same lane, even when a particular slot consistently won with identical inputs. | Human starting slots rotate one position each rematch with the same roster. Lobby ownership, driver identity and fixed AI grid positions stay independent of the rotation. |

## Recovery and timing

The browser keeps a private ticket in memory. Only one transport owns a seat at a time. The replacement receives a fresh ticket, the complete grid and the latest authoritative state. If the original connection has already closed, the room keeps a 12-second reservation from the moment the server detected the loss. AI drives until the owner returns. Reloading the tab discards the ticket. Server restarts discard all rooms.

Leave releases a seat when delivered. If the driver backs out while offline, the next greeting lets the client send a ticketed leave before another join. The server ignores requests from an attached client, unknown tickets and tickets belonging to connected drivers. A tab that never reconnects leaves its seat to expire. On intentional shutdown the client stops polling and allows the socket to drain before terminating its network worker.

The room server accepts controls without a tick on the first grid. Such controls expire based on arrival time. Echoing the integer tick of the latest state enables delayed-command rejection. A stalled sender can still experience a pause, particularly when its OS or network proxy has queued older data outside the WebSocket send buffer.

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

## Motion between server updates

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
