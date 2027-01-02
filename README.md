# FVS Dashboard

A self-hosted, CarPlay-style dashboard for Fleet 1, live at `https://fleet1.lan` on the Fleet 1
network and over Tailscale. The remote entry point is `https://fleet1.cloud`
behind Cloudflare Access. Vanlab owns the cloud route. Both sites use
their own same-origin gateway paths for cluster data and test-light control.
Direct links to LAN services still require a route to the local network.

| View | Contents | Data |
|---|---|---|
| Fleet 1 (default) | Lights, climate, door lock, vehicle status and presence | Sample, except the test light, which is controlled through Home Assistant. No sign-in is needed on the Fleet 1 network. |
| Cameras | The four exterior cameras. Each opens its live feed in Home Assistant. | Live from Frigate |
| Map | Van location, sun times, 3D buildings, saved places and a city brief | Sample location. The brief comes from Wikipedia, Wikidata and Wikimedia Commons, looked up by city name and kept in each browser for 30 days. Places are saved in each browser. |
| Vanlab | Edge, firewall, Frigate, node and alert status, plus service links | Live from Prometheus, through the gateway |
| Settings | Navigation bar position, limited to the sides that fit the screen, glass clarity and camera preview quality | Saved in each browser |

## Getting started

```bash
npm install
npm run dev     # http://localhost:5173
npm run lint    # find likely mistakes with Oxlint
npm test        # logic tests, needs Node 22.18 or later
npm run build   # type-check and build static files to dist/
```

The test light and the Vanlab tab go through the gateway in `server/`, which the dev server runs too. It
holds the Home Assistant token, so browsers never see it. Copy `.env.example` to `.env.local` and add a token to use
the light. Everything else works without one.

Vanlab and Cameras need a connection to the Fleet 1 network and trust in its internal CA. The code
and URLs call the Fleet 1 and Vanlab tabs `van` and `homelab`.

## Deployment

`make sync` publishes `main` and commits the built site to the `deploy` branch on Gitea, which
Argo CD watches. Expect the new version at `https://fleet1.lan` within about five minutes. Open
dashboards then reload themselves. See `AGENTS.md` for details.

## Structure

```
server/                  # Gateway to Home Assistant and Prometheus: the only code that holds a token
src/
├── types/               # Data contracts
├── data/                # Sample data and service links
├── services/            # Only place that reads data or sends commands
└── components/
    ├── shell/           # Dock and status bar
    ├── views/           # One file for each tab
    └── ui/              # Shared pieces
```

To connect real van controls, implement `VanControlService` from
`src/types/controls.ts` and swap it in `src/services/vanControlService.ts`.

## Earlier work

The April 2026 prototype and the original design documents are kept in Git history, for reference
only: the [prototype](https://github.com/jesseflorig/fvs-dashboard/tree/95f07f4ab281b676ece8b4b74d619dfd19bc62cb)
and the [design documents](https://github.com/jesseflorig/fvs-dashboard/tree/fe91385d8e13c1b21b61386a8ff02b746a1eaa66/specs).
