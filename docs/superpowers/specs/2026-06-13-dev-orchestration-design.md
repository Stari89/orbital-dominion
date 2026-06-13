# Dev Orchestration Scripts — Design

**Date:** 2026-06-13
**Status:** Approved

## Problem

The root `npm run dev` is a stub (`echo 'TODO: orchestrate dev'`). Running the
game today means opening two terminals and remembering two different commands:

```bash
cd packages/server && bun --watch src/main.ts   # WS server on :4000
cd packages/client && npx vite                    # client dev server on :3000
```

We want a single command that launches the right processes together, with
readable prefixed logs and clean teardown, working on Windows/PowerShell as well
as Unix shells.

## Goal

Replace the stub with `concurrently`-driven scripts:

- `npm run dev` — the everyday loop: server + client.
- `npm run dev:all` — adds the standalone viewer.
- `npm run dev:viewer` — viewer alone (it needs no server).

## Approach

Use [`concurrently`](https://www.npmjs.com/package/concurrently) (`^9.x`) as a
root `devDependency`. It is purpose-built for running multiple long-lived
processes: named/colored log prefixes, `--kill-others` so one crash tears down
the rest, and correct process-tree teardown on Ctrl-C across platforms
(including the Windows case, which is awkward to get right with bare shell
backgrounding).

Alternatives considered:

- **`npm-run-all` (`run-p`)** — comparable, but weaker output prefixing.
- **Hand-rolled `child_process.spawn` Node script** — zero deps and full
  control, but more code to maintain for no concrete benefit here.

`concurrently` was chosen for being the smallest, most direct fit.

## Design

### Root `package.json` scripts

```jsonc
"dev":        "concurrently --kill-others --names \"server,client\" --prefix-colors \"cyan,green\" \"npm:dev:server\" \"npm:dev:client\"",
"dev:all":    "concurrently --kill-others --names \"server,client,viewer\" --prefix-colors \"cyan,green,magenta\" \"npm:dev:server\" \"npm:dev:client\" \"npm:dev:viewer\"",
"dev:server": "npm run -w packages/server dev",
"dev:client": "npm run -w packages/client dev",
"dev:viewer": "npm run -w packages/viewer dev",
```

- The `dev:server` / `dev:client` / `dev:viewer` targets are thin delegators to
  the existing per-package `dev` scripts (`bun --watch src/main.ts`, `vite`,
  `vite`). The `bun`/`vite` invocations stay defined in exactly one place
  (each package's own `package.json`); the root never duplicates them.
- `concurrently`'s `npm:` shorthand expands `npm:dev:server` →
  `npm run dev:server`, keeping the command strings short.
- Each leaf target remains independently runnable.

### Ports (already deconflicted, no change needed)

| Process       | Port |
| ------------- | ---- |
| client (vite) | 3000 |
| viewer (vite) | 3001 |
| server (WS)   | 4000 |

`dev:all` runs two Vite servers at once; because the client and viewer pin
distinct ports in their `vite.config.ts`, there is no collision.

### Behavior

- `npm run dev` → server (`bun --watch`, :4000) + client (vite, :3000).
- `npm run dev:all` → the above + viewer (vite, :3001).
- `npm run dev:viewer` → viewer alone.
- `--kill-others`: if any process exits or crashes, the rest are torn down — no
  orphaned ports. Ctrl-C kills the whole tree.

### Documentation

The server's `dev:server` target requires **Bun** on PATH. Add a one-line note
to the Commands section of `CLAUDE.md` (and `README.md`) stating the
prerequisite. No runtime Bun-presence check is built — that is the YAGNI line;
`concurrently` will surface the failure clearly via the `[server]` prefix if Bun
is missing.

## Out of Scope

Deliberately excluded (revisit only when a concrete need appears):

- Build ordering / staged startup — shared is consumed as raw TS, so there is no
  rebuild step to sequence.
- Watch-rebuild for `shared`/`render` — same reason; raw TS, no build.
- Server-readiness gating before the client starts — the client tolerates the
  server being absent (it's a WebSocket connection that reconnects).

## Testing

This is build/process glue, not application logic, so there are no unit tests.
Verification is manual:

1. `npm run dev` brings up both server and client; logs are prefixed
   `[server]` / `[client]`; Ctrl-C kills both cleanly with no orphaned port.
2. `npm run dev:all` additionally brings up the viewer on :3001.
3. `npm run dev:viewer` runs the viewer on its own.
