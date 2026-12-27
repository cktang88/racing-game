# Multiplayer review

## Reproduced failures

| Scenario | Earlier build | Revised behavior |
| --- | --- | --- |
| A phone changes networks before TCP closes the old connection | A second local WebSocket carrying the correct private token received “Seat unavailable” while the first connection was paused. | A valid token can replace the old transport in its existing slot. The server closes the stale socket and discards its held inputs. The room count, driver ID and host order survive the swap. |
| A stalled connection delivers old steering and item commands together | A brake command more than three seconds old became active when received. | Controls can include the latest server tick observed by the client. The server rejects future, regressing and expired timestamps. Transit time counts toward the 1.5 s held-control timeout. |
| A host stops responding in the lobby | A silent host could occupy the first slot for nearly 30 seconds. The other drivers could see available seats that were still reserved. | Two heartbeat checks normally detect a missing response within 4–8 seconds. The next connected driver gains hosting rights, and the lobby reports how many disconnected seats are reserved. |
| A driver leaves after crossing the line | A completed human finish could gain an AI badge. | Only unfinished cars switch to AI when a driver leaves the heat. |
| A guest falls behind the snapshot stream | The server could queue 64 KiB of updates in its WebSocket send buffer before skipping replaceable snapshots. | The queue threshold is 16 KiB per guest. Grids, host changes and results still go through. |
| Drivers request different circuits | Matchmaking accepted any open room. | A quick race matches drivers who selected the same circuit. A private host can change tracks while the lobby is open. An invitation always uses the host's choice. |

## Recovery and timing

The browser needs the private token from its most recent successful connection. Only one transport owns a seat at a time. The replacement receives a fresh token, the complete grid and the latest authoritative state. If the original connection has already closed, the room keeps a 12-second reservation from the moment the server detected the loss. AI drives until the owner returns. An explicit Leave ends the reservation immediately. Server restarts discard all rooms.

The room server accepts controls without a tick on the first grid. Such controls expire based on arrival time. Echoing the integer tick of the latest state enables delayed-command rejection. A stalled sender can still experience a pause, particularly when its OS or network proxy has queued older data outside the WebSocket send buffer.

## Checks

Run from the repository root with dependencies installed.

```sh
node --test test/network.test.js
npm run test:network
RACE_SOAK=1 node --test test/network.test.js
```

- The fast tests use real loopback sockets. Selected checks advance the server clock or set a short heartbeat. The send-buffer check substitutes a reported queue depth of 32 KiB for one receiver, then releases it to confirm that it receives a fresh snapshot and the same results as the host.
- An eight-client timing run observed 1,600 intervals, a 50.0 ms mean, a 57.2 ms 95th percentile and a 60.3 ms 99th percentile. The longest gap was 62.2 ms. Payloads averaged 66.3 kB/s per driver in that build. See the [previous timing runs](validation.md) for variability.
- The optional full race delays controls by 10–115 ms, discards every fourth state at one guest, replaces a half-open host transport and reconnects a second guest after an abrupt disconnect. One driver holds the brake to exercise the 15-second finish grace. In the first run, the winner finished at 56.86 s and the clock stopped at 71.88 s. The guest ignored 374 snapshots. All eight recipients agreed on the complete results and returned to a fresh grid in the original room.

These tests exercise a single process on one host. Discarding snapshots at a client tests gameplay recovery. Actual WebSocket transport uses TCP, which retransmits lost packets and can delay later updates behind an earlier loss. Results on a busy remote host, cellular handoffs and cross-region latency still need field testing.
