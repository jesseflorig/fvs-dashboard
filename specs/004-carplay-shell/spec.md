# 004: CarPlay-style shell with van controls and homelab

**Status**: In progress
**Supersedes**: 001-initial-dashboard, 002-grid-layout and 003-theme-toggle. The
earlier code is kept at tag `archive/2026-04-prototype`.

## Goal

A touch-friendly, CarPlay-style dashboard served at `https://fleet1.lan`, used from
a MacBook over the wired network or Tailscale. Van controls are the default view.
The homelab is one tap away.

## Requirements

- **FR-001**: A persistent dock switches between Van, Homelab and Map. Van opens by default.
- **FR-002**: Each view has its own URL hash so it can be bookmarked and survives a reload.
- **FR-003**: Van shows lights, climate, door lock and vehicle status, with touch targets of at least 44px.
- **FR-004**: While controls are not connected to hardware, the Van and Map views say so on screen.
- **FR-005**: Homelab shows live edge, firewall, Frigate, node and alert status from Prometheus, and links to services.
- **FR-006**: If Prometheus is unreachable or returns nothing, Homelab says so. It never shows missing data as healthy.
- **FR-007**: Layout works in landscape (dock on the left) and portrait (dock at the bottom).
- **FR-008**: No credentials in the build or repository.

## Out of scope for this feature

- Commands to real devices. See Next.
- Deployment and network changes, which belong in the `vanlab` repository.
- Light theme. The prototype is in the archive tag.

## Next

1. Deploy to K3s with Argo CD from the `deploy` branch and replace the placeholder on `fleet1.lan`.
2. Allow port 443 from VLAN 10 so `https://fleet1.lan` works over Tailscale.
3. Connect `vanControlService` to Home Assistant, signing in through its OAuth flow so
   no token is embedded. Decide which controls need confirmation, starting with the lock.
