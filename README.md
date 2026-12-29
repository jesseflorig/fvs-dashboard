# FVS Dashboard

A self-hosted, CarPlay-style dashboard for Fleet 1, intended for `https://fleet1.lan`.

| View | Contents | Data |
|---|---|---|
| Van (default) | Lights, climate, door lock and vehicle status | Sample only. Controls do not operate the van yet. |
| Homelab | Edge, firewall, Frigate, node and alert status, plus service links | Live from Prometheus |
| Map | Van location | Sample only |

## Getting started

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # logic tests, needs Node 22.18 or later
npm run build   # type-check and build static files to dist/
```

Homelab needs a connection to the Fleet 1 network and trust in its internal CA.

## Deployment

`make sync` publishes `main` and commits the built site to the `deploy` branch on Gitea, which
Argo CD watches. The cluster side is not set up yet. See `CLAUDE.md` for details.

## Structure

```
src/
├── types/               # Data contracts
├── data/                # Sample data and service links
├── services/            # Only place that reads data or sends commands
└── components/
    ├── shell/           # Dock and status bar
    ├── views/           # Van, Homelab and Map
    └── ui/              # Shared pieces
```

To connect real van controls, implement `VanControlService` from
`src/types/controls.ts` and swap it in `src/services/vanControlService.ts`.

## Earlier work

The April 2026 prototype is kept at tag `archive/2026-04-prototype`, for reference only.
Specs 001 to 003 describe it. Spec 004 covers the current design.
