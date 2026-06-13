# Dev Orchestration Scripts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stubbed root `npm run dev` with `concurrently`-driven scripts that launch server + client (+ optional viewer) together with prefixed logs and one-Ctrl-C teardown.

**Architecture:** Add `concurrently` as a root devDependency. Root `package.json` gains thin `dev:server`/`dev:client`/`dev:viewer` delegators (each just `npm run -w packages/<pkg> dev`) plus `dev` and `dev:all` that run combinations of them via `concurrently`. No per-package files change. Docs note the Bun prerequisite.

**Tech Stack:** npm workspaces, `concurrently` ^9, Bun (server), Vite (client/viewer).

**Spec:** `docs/superpowers/specs/2026-06-13-dev-orchestration-design.md`

---

### Task 1: Add `concurrently` dependency

**Files:**

- Modify: `package.json` (root) — `devDependencies`
- Modify: `package-lock.json` (generated)

- [ ] **Step 1: Install concurrently as a root dev dependency**

Run from repo root:

```bash
npm install --save-dev --save-exact=false concurrently@^9
```

Expected: `package.json` `devDependencies` gains `"concurrently": "^9.x.x"`; `package-lock.json` updates. No errors.

- [ ] **Step 2: Verify the binary resolves**

Run:

```bash
npx concurrently --version
```

Expected: prints a `9.x.x` version string, exits 0.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "build: add concurrently dev dependency"
```

---

### Task 2: Wire up the dev orchestration scripts

**Files:**

- Modify: `package.json` (root) — `scripts`

- [ ] **Step 1: Replace the `dev` stub and add the orchestration scripts**

In root `package.json`, the `scripts` block currently contains:

```jsonc
"dev": "echo 'TODO: orchestrate dev'",
```

Replace that single line with these five lines (keep the rest of `scripts` — `build`, `lint`, `typecheck`, `test`, `format`, `prepare`, etc. — unchanged):

```jsonc
"dev": "concurrently --kill-others --names \"server,client\" --prefix-colors \"cyan,green\" \"npm:dev:server\" \"npm:dev:client\"",
"dev:all": "concurrently --kill-others --names \"server,client,viewer\" --prefix-colors \"cyan,green,magenta\" \"npm:dev:server\" \"npm:dev:client\" \"npm:dev:viewer\"",
"dev:server": "npm run -w packages/server dev",
"dev:client": "npm run -w packages/client dev",
"dev:viewer": "npm run -w packages/viewer dev",
```

- [ ] **Step 2: Verify the JSON is valid and scripts are present**

Run:

```bash
node -e "const s=require('./package.json').scripts; ['dev','dev:all','dev:server','dev:client','dev:viewer'].forEach(k=>{if(!s[k])throw new Error('missing '+k)}); console.log('ok')"
```

Expected: prints `ok`, exits 0.

- [ ] **Step 3: Verify each delegator forwards to an existing package script**

Run (confirms the per-package `dev` targets the delegators forward to exist, without launching long-lived processes):

```bash
node -e "['server','client','viewer'].forEach(p=>{const d=require('./packages/'+p+'/package.json').scripts.dev; if(!d)throw new Error('packages/'+p+' has no dev script'); console.log(p+' dev = '+d)})"
```

Expected:

```
server dev = bun --watch src/main.ts
client dev = vite
viewer dev = vite
```

- [ ] **Step 4: Commit**

```bash
git add package.json
git commit -m "build: orchestrate dev with concurrently (dev, dev:all, dev:viewer)"
```

---

### Task 3: Document the Bun prerequisite

**Files:**

- Modify: `CLAUDE.md` — Commands section
- Modify: `README.md`

- [ ] **Step 1: Update the Commands section in `CLAUDE.md`**

The Commands section currently documents running the pieces separately with this note after the code block:

```
The server requires **Bun** (uses `Bun.serve`, `bun --watch`). The client and shared package run under Node/Vite.
```

Immediately **before** that paragraph, add a short subsection describing the new orchestrated commands:

````markdown
Orchestrated dev (one command, prefixed logs, Ctrl-C kills all):

\```bash
npm run dev # server (:4000) + client (:3000)
npm run dev:all # the above + viewer (:3001)
npm run dev:viewer # viewer alone
\```

`npm run dev` and `dev:server` require **Bun** on PATH (the server uses `Bun.serve`).
````

(Use real backticks — the `\`` above is escaped only for this plan.)

- [ ] **Step 2: Update `README.md` with the same commands**

Read `README.md` first to match its existing style/heading conventions. Add (or update, if a dev/run section already exists) a short "Running locally" snippet:

````markdown
## Running locally

Requires **Bun** (server) and Node (client). Then:

\```bash
npm install
npm run dev # server :4000 + client :3000
npm run dev:all # also starts the viewer on :3001
\```
````

If `README.md` already has a running/usage section, fold these commands into it rather than duplicating — keep one source of truth in the file.

- [ ] **Step 3: Verify docs lint/format clean**

Run:

```bash
npm run format:check
```

Expected: passes (or reports only files you intend to fix — if it flags the edited docs, run `npm run format` and re-stage). Exits 0 after formatting.

- [ ] **Step 4: Commit**

```bash
git add CLAUDE.md README.md
git commit -m "docs: document orchestrated dev commands and Bun prerequisite"
```

---

### Task 4: Manual verification (no automated tests — process glue)

This task has no unit tests by design (see spec "Testing"). Verify behavior by running the commands. These are long-lived processes — start each, observe, then Ctrl-C.

- [ ] **Step 1: Verify `npm run dev` starts both processes**

Run:

```bash
npm run dev
```

Expected:

- Log lines are prefixed `[server]` (cyan) and `[client]` (green).
- `[server]` reports listening on `ws://localhost:4000` (or equivalent startup line).
- `[client]` reports Vite serving on `http://localhost:3000`.

Then press Ctrl-C.

Expected: both processes terminate; the shell returns to a prompt with no lingering process. Confirm nothing still holds the ports:

```bash
# Windows (PowerShell):
Get-NetTCPConnection -LocalPort 4000,3000 -ErrorAction SilentlyContinue
# Expected: no output (ports free)
```

- [ ] **Step 2: Verify `--kill-others` tears down on a crash**

Run `npm run dev`, then in the running terminal stop just the server by killing the Bun process (or trigger a server crash). Expected: `concurrently` reports the server exited and tears down the client too — you return to a prompt rather than being left with an orphaned Vite server.

(If manually killing one child is impractical, this is adequately covered by the clean Ctrl-C teardown in Step 1; note that and move on.)

- [ ] **Step 3: Verify `npm run dev:all` adds the viewer**

Run:

```bash
npm run dev:all
```

Expected: three prefixes `[server]`/`[client]`/`[viewer]`; viewer Vite serves on `http://localhost:3001`; client still on `3000`; no port-collision warning. Ctrl-C kills all three.

- [ ] **Step 4: Verify `npm run dev:viewer` runs the viewer alone**

Run:

```bash
npm run dev:viewer
```

Expected: viewer Vite serves on `http://localhost:3001` with no server/client started. Ctrl-C kills it.

- [ ] **Step 5: No commit**

Verification only — no code change. If any step revealed a defect, fix it in the relevant task above and re-verify.

---

## Notes for the implementer

- Do **not** modify any `packages/*/package.json` — the per-package `dev` scripts (`bun --watch src/main.ts`, `vite`, `vite`) already exist and are the single source of truth that the root delegators forward to.
- Ports are already pinned in `packages/client/vite.config.ts` (3000) and `packages/viewer/vite.config.ts` (3001); do not change them.
- Branch is `feature/orchestration-scripts`. Per project workflow: open a PR when done and let the user merge — do not merge to master yourself.
