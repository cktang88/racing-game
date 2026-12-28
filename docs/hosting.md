# Hosting Turbolido

Run **one Node process per game server** at the site root. The HTTP server and the authoritative race simulation share a port. Players, invites and reconnects must reach the same process because rooms and seat reservations live in memory. Restarting ends those sessions.

## Local development

Use Node 22.13 or newer. Run `npm ci` and `npm run dev`, then open [localhost](http://localhost:3000). Vite hot reload and game WebSockets share the listener. The development server exposes source files, so keep it on a trusted network.

## Production

```sh
npm ci
npm test
npm run build
npm start
```

The process listens on `0.0.0.0` and reads `PORT` from the environment. The default is 3000. For loopback only, use `npm start -- --local`. The production server loads the built files into memory once, including about 46 MB of game assets and additional compressed variants. Start a new process after changing `dist/`.

`npm run build:server` also verifies browser and server simulations and creates `artifacts/release-server/Turbolido-server.zip`. The ZIP runs with Node alone. Keep `dist`, `server`, `shared` and `node_modules` together with `package.json`. Use `npm run test:package` to smoke-test the unpacked server independently of the checkout.

To run the same service in Docker behind a local proxy, use the commands below.

```sh
docker build -t turbolido .
docker run --rm -p 127.0.0.1:3000:3000 turbolido
```

The image builds the client, prunes development dependencies and runs Node as the unprivileged `node` user. If you change the container's `PORT`, match the port on the right side of `-p`. The built-in health check uses that same variable.

## Public play

Serve HTTPS through a reverse proxy and point the public hostname at it. The client selects `wss://` on HTTPS and `ws://` on plain HTTP. WebGPU and clipboard access require a secure context such as HTTPS or localhost. On a LAN, share the host's network address and expect WebGL on plain HTTP.

The shared simulation and renderer load as separate chunks. In the December review, the main entry transferred about 521 kB with gzip. WebGPU added about 199 kB when requested. A minimal Caddy site handles compression, TLS and WebSocket upgrades. Substitute your hostname.

```caddyfile
race.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
}
```

For other proxies, preserve the public `Host` including any nonstandard port. Forward HTTP/1.1 upgrades with the `Upgrade` and `Connection` headers on exactly `/race`. A 90-second idle timeout leaves room for a heartbeat every 2.5 seconds. Keep that path out of proxy caches. The production content policy allows the same-host socket, game modules, local worker, audio, fonts and inline styles.

## Operations and release checks

- Probe `GET /healthz` or `HEAD /healthz` for an uncached 200. The service refuses to start without `dist/index.html`. A plain HTTP request to `/race` returns 426. A real WebSocket handshake returns 101.
- Stop between races. On SIGTERM or SIGINT, Node stops accepting connections and sends close code 1001 to lobby, menu and racing clients. After five seconds it releases any remaining sockets. Give the process at least ten seconds before a forced stop.
- Reserve `/assets/` for Vite output. Files with Vite hashes get a one-year immutable cache lifetime. HTML and stable names such as `/Cinder.mp3` and `/caldera.webp` revalidate with content ETags or modification dates. A cached client can still request an old lazy chunk after an upgrade. Reload the page to pick up the new entry point.
- The hosting review found that unknown upgrades could hang, music seeks could return incorrect bytes and idle menu sockets could delay shutdown. [HTTP tests](../test/http.test.js) cover those cases on OS-assigned loopback ports. A production browser check also verified room creation, the impact worker and 206 responses for streaming music.
- [CI](../.github/workflows/ci.yml) runs a clean install, the unit and integration tests, and the production build on Node 22 and 24 for pull requests and pushes to main.
