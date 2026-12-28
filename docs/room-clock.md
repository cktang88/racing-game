# Room timing

One monotonic deadline drives every room. Each tick advances the deadline by exactly 1/60 second. Server snapshots still go out every third tick. The next timeout accounts for the cost of the preceding tick, rounds the remaining delay up to a whole millisecond and waits at least one millisecond. An early callback cannot advance the simulation. A stalled host still caps the accumulated lateness at 150 ms before catching up, with the same rules for every car.

## Local measurements

The previous 8 ms poll and the deadline timer each ran ten eight-client loopback races. Five used the server event loop for the clients and five used a separate client process. Each run measured 200 consecutive intervals after green. The same Node 24 Linux VM ran both versions in sequence. The measurements include tracing overhead and host scheduling noise.

| Measurement | 8 ms poll | Deadline timer |
| --- | ---: | ---: |
| Timer callbacks per second | 120.2 | 65.4 |
| Median lateness of a due callback | 4.20 ms | 0.82 ms |
| p95 lateness of a due callback | 8.00 ms | 1.84 ms |
| Mean time between broadcasts | 50.005 ms | 49.999 ms |
| p95 time between broadcasts | 57.02 ms | 52.50 ms |
| p95 absolute deviation from 50 ms between broadcasts | 7.67 ms | 4.50 ms |
| p95 time between client arrivals | 57.21 ms | 53.75 ms |
| p99 time between client arrivals | 63.56 ms | 61.92 ms |

Broadcast intervals were measured at the end of each send to the grid. Arrival timestamps were taken at the start of each client message callback. Each version produced 2,000 broadcast intervals and 16,000 client intervals. Eight receivers share each broadcast, so arrival samples are correlated. No snapshots were skipped.

The shorter routine waits did little for large outliers. Both versions had 12 broadcast intervals more than 20 ms away from target. Four uninstrumented checks returned client p95 values of 56.7 and 56.6 ms with polling and 51.3 and 53.7 ms for the deadline timer. Their longest gaps were 60.0 ms and 90.0 ms respectively. Under concurrent rendering load, six more paired runs saw gaps up to 398 and 477 ms respectively. A late host can outlast the client's 180 ms forecast. Deploy the room server with CPU headroom and measure on the intended network.

## Reading a long gap

- A late receiver can stretch a gap even with a healthy server. One separate-process run showed an 86.6 ms client gap while the longest broadcast interval in the entire run was 58.0 ms.
- In a different run the server thread used 3.5 ms of CPU during a 50 ms sampling interval. Independent 3 ms sleep probes on all five virtual CPUs woke after 43–44 ms around that same instant. Host scheduling can stall both ends of loopback.
- Real work also contributes. One run saw a single 22.7 ms simulation step. The measurements include any preemption during that step. A timing log without sender, receiver and scheduler traces cannot establish the cause of an individual stall.

Run `node --test test/room-clock.test.js test/network.test.js` for deterministic deadline and live socket checks. Use `npm run test:network` for a fresh local timing sample. The local harness includes JSON decoding and control sends in its client intervals. It cannot measure internet latency, TCP retransmits or frame rate on a player's device.
