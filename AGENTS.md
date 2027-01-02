# fvs-dashboard Development Guidelines

React 19, TypeScript 5 (strict, targeting ES2020), Vite 6, Tailwind CSS v4 with Untitled UI design
tokens, and MapLibre. The site is static files. A small Node service in `server/`, the gateway, controls
real devices and reads Prometheus. The site must still open without it.

## Planning and documentation

- When the shared Vault is available, read `Projects/FVS Dashboard/` there first: `Spec.md` for
  scope and `Architecture.md` for design constraints. The repository must stay usable without it.
- For a substantial change, agree the requirements and acceptance checks in the Vault and record
  the choice in `Decision Log.md`. Routine fixes need only a pull request and tests.
- After a release, update the Vault notes with what changed and what was checked.
- Keep private notes and credentials out of commits.

## Project Structure

```text
src/
├── types/          # Data shapes
├── data/           # Sample data and service links
├── services/       # Only place that reads data or sends commands
├── hooks/          # Shared React hooks
├── components/
│   ├── ui/         # Shared pieces
│   ├── shell/      # Dock, status bar and background
│   ├── views/      # One file for each tab
│   └── panels/     # Map panels
├── App.tsx
└── main.tsx
server/             # Gateway to Home Assistant and Prometheus, run by the dev server and by server/main.js
tests/              # Logic tests, workflow tests and the camera preview checklist
scripts/            # Deploy script
deploy/             # Kubernetes manifests
dist/               # Build output
```

## Commands

```bash
npm run dev     # Live updates at http://localhost:5173
npm run build   # Build to dist/
npm test        # Logic tests (Node built-in runner)
make check      # Lint, all tests and the build, on a clean worktree
npm run lint    # Oxlint, for correctness, React hooks and use of any
```

Use `npm run dev` for interface work and reuse a server that is already running. Component edits reach
the browser without a refresh and keep unsaved state. Restart it after changing `vite.config.ts` or dependencies. Before handing off, run
`make check`, which tests the production build.

## Git Workflow

Gitea is authoritative. GitHub is a public copy of `main`. Treat everything merged to `main`,
including its full commit history, as public. The push, merge and sync commands come from the
private `repo-tools` repository on Gitea, which `vanlab` also uses. Clone it beside this one. Building
and testing work without it. Unlike in `vanlab`, `make sync` here also deploys.

1. Branch from current `main` as `NNN-short-description`, using the next unused number. Commit only on feature branches.
2. Review every outgoing commit for secrets and private data.
3. With approval, `make pr` runs `make check`, pushes the branch to Gitea and opens a PR there.
   A failed check stops the push.
4. With merge and publication approval, `make merge` runs `make check` again, merges the reviewed
   branch on Gitea and runs `make sync`. After a web merge, run `make sync` yourself.
5. `make sync` needs a clean worktree. It switches to `main`, fast-forwards from Gitea and
   publishes that commit to GitHub, then runs `make deploy`. If GitHub is unreachable, run it
   again later, or run `make deploy` to ship without waiting for GitHub.
6. `make mirror-check` compares local, Gitea and GitHub `main` without changing anything.
7. After verifying a merge, delete its branch locally with `git branch -d` and on Gitea. No separate
   approval is needed. Never delete `main` or `deploy`.

Never bypass hooks, force-push or push feature branches to GitHub. If the two `main` branches
diverge, inspect the extra commits instead of forcing a sync.

Workflow tests: `python3 -m unittest tests.test_git_workflow tests.test_deploy tests.test_seal_token`

## Deployment

`make deploy` tests and builds the current Gitea `main`, then commits the compressed site and the
manifests in `deploy/` to the `deploy` branch on Gitea. Argo CD syncs that branch to
`https://fleet1.lan` automatically, which took about four minutes when measured. Open dashboards
reload within about two minutes after that. Local and unmerged changes never ship.
Do not edit `deploy` by hand or push it to GitHub.

- Confirm a release: `curl -s https://fleet1.lan` should name the same `/assets/index-*.js` file as
  the build. During a rollout, requests can get either version.
- Preview the output: `bash scripts/deploy.sh render HEAD <new-folder>`
- Undo a release: revert it on `main`, then run `make sync`.
- The site is served from ConfigMaps, which are limited to 1 MiB each. The build fails if it
  outgrows them.
- Files in `public/` subfolders are not mounted. Add a volume in `deploy/deployment.yaml` first.

## Gateway

- Only `server/` reads the token. It comes from `HASS_TOKEN`, in `.env.local` on a Mac. Never give it a
  `VITE_` prefix, print it or send it to the browser. The build fails if a token is in the site.
- Anyone who can open the dashboard can use what the gateway allows, without signing in. Add devices only
  by name in `server/lights.ts`, check every value, and never pass on a request as it came. Keep the
  door lock out.
- Prometheus queries are fixed in `server/prometheus.ts`. Never run one that a browser sends.
- On the rack it is the separate `fvs-gateway` deployment, and `HASS_TOKEN` comes from
  `deploy/gateway-secret.yaml`. To replace the token, update `.env.local`, run `bash scripts/seal-token.sh`,
  release it, then restart that deployment.
- It runs TypeScript directly in Node, with no packages. Node has no type definitions here, so code
  that uses Node's own modules stays in plain JavaScript.

## Code Style

- Fix lint findings instead of turning rules off. If a rule is wrong for one line, disable only that rule
  there and say why. Rules are in `.oxlintrc.json`.
- TypeScript strict mode. Any use of `any` needs such an exception, with a comment explaining why.
- Define data shapes in `src/types/` before the code that uses them.
- Components read data and send commands through `src/services/`. Never import sample data directly.
- Give each component one clear job. Keep data fetching and app logic out of `src/components/ui/`.
- Follow Untitled UI design tokens (color, spacing, typography).
- Build only what the requirement needs. Justify any new dependency.
