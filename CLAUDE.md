# fvs-dashboard Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-04-13

## Active Technologies
- TypeScript 5 (strict mode) + React 19, Vite 6, Tailwind CSS v4, Untitled UI (003-)
- Static fixture files in `src/data/` (003-)

- TypeScript 5 (strict mode), targeting ES2020 + React 19, Vite 6, Tailwind CSS v4, Untitled UI (CLI init), (001-initial-dashboard)

## Project Structure

```text
src/
├── types/          # TypeScript interfaces (vehicle.ts)
├── data/           # Static fixture files
├── services/       # Service layer (vehicleService.ts)
├── components/
│   ├── ui/         # Untitled UI primitives
│   ├── shell/      # Dock and status bar
│   ├── views/      # Van, Homelab and Map
│   └── panels/     # Map panel
├── App.tsx
└── main.tsx
specs/              # Feature specs, plans, and research
dist/               # Build output (static assets)
```

## Commands

```bash
npm run dev     # Start dev server
npm run build   # Build to dist/
npm test        # Logic tests (Node built-in runner)
npm run lint    # Not working: eslint is not installed or configured
```

## Git Workflow

Gitea is authoritative. GitHub is a public copy of `main`. Treat everything merged to `main`,
including its full commit history, as public. The workflow matches the `vanlab` repository.

1. Branch from current `main` as `NNN-short-description`. Commit only on feature branches.
2. Review every outgoing commit for secrets and private data.
3. With approval, `make pr` pushes the branch to Gitea and opens a PR there.
4. With merge and publication approval, `make merge` merges the reviewed branch on Gitea and
   runs `make sync`. After a web merge, run `make sync` yourself.
5. `make sync` needs a clean worktree. It switches to `main`, fast-forwards from Gitea and
   publishes that commit to GitHub. If GitHub is unreachable, run it again later.
6. `make mirror-check` compares local, Gitea and GitHub `main` without changing anything.
7. Delete merged local branches with `git branch -d`. Ask before deleting remote branches.

Never bypass hooks, force-push or push feature branches to GitHub. If the two `main` branches
diverge, inspect the extra commits instead of forcing a sync.

Workflow tests: `python3 -m unittest tests.test_git_workflow`

## Code Style

- TypeScript strict mode — no `any` without explicit justification comment
- All data shapes defined in `src/types/` before implementation
- Components read data through `src/services/` — never import fixtures directly
- Follow Untitled UI design tokens (color, spacing, typography) for all UI

## Recent Changes
- 003-: Added TypeScript 5 (strict mode) + React 19, Vite 6, Tailwind CSS v4, Untitled UI

- 001-initial-dashboard: Added TypeScript 5 (strict mode), targeting ES2020 + React 19, Vite 6, Tailwind CSS v4, Untitled UI (CLI init),

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
