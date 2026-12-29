# Plan: CarPlay-style shell

## Approach

- `App` holds the active view, taken from the URL hash.
- `vanControlService` is an in-memory store behind an interface. Home Assistant
  replaces the implementation later without component changes.
- `homelabService` queries the Prometheus HTTP API from the browser. Prometheus already
  allows cross-origin reads, and its LAN API route needs no login, so no backend is needed.
- The map loads on demand because MapLibre is much larger than the rest of the app.

## Constitution check

| Principle | Result |
|---|---|
| I. Component-first | Pass. Views compose small components from `components/ui`. |
| II. Type safety | Pass. Shapes live in `src/types`. |
| III. Static-first data layer | **Deviation.** Van data is stubbed behind a service. Homelab reads real data because it already exists, still only through the service layer. |
| IV. Simplicity | Pass. The unused grid layout system is removed. |
| V. Static builds | Pass. Output is static files. |
| VI. Untitled UI | Pass for tokens. Dock and control tiles are custom because the library has no equivalent. |

## Tests

Logic tests use Node's built-in runner (`npm test`, Node 22.18 or later) to avoid a new
dependency. Vitest remains the constitution's choice if component tests are added.
