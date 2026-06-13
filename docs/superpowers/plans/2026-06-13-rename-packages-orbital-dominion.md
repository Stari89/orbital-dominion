# Rename packages to Orbital Dominion — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the npm scope `@orbital-dominion/*` to `@orbital-dominion/*` and update stale `the-game` references across the repo, then rename the GitHub repo.

**Architecture:** Pure naming refactor — no logic changes. The scope token `@orbital-dominion/` is unique, so a global token replace is safe; a few bare references get targeted edits; the lockfile is regenerated. Verification is the existing test/typecheck/lint suite plus a clean grep.

**Tech Stack:** npm workspaces, TypeScript, Vitest, Bun (server), Vite (client/viewer), `gh` CLI.

Spec: `docs/superpowers/specs/2026-06-13-rename-packages-orbital-dominion-design.md`

---

## Files touched

- **Bulk** (scope token): all `packages/*/package.json`, `packages/*/src/**`, `packages/*/tests/**`, `packages/*/*.config.ts`, `docs/**`, `README.md`, `CLAUDE.md`.
- **Targeted:** root `package.json` (name), `.gitignore` (comment), `CLAUDE.md` (prose title).
- **Regenerated:** `package-lock.json`.
- **External:** GitHub repo name.

---

### Task 1: Global scope-token replace

**Files:** every tracked file containing `@orbital-dominion/`.

- [ ] **Step 1: Confirm the literal folder-path references that must be preserved**

Run:

```bash
grep -rn "development[\\/]the-game" --include=*.md . | head
```

Expected: any hits are literal `d:\development\the-game` folder paths (the working directory). These must NOT change — the folder is not renamed. Note the files so Step 2 can avoid them. The token `@orbital-dominion/` never appears in a folder path, so the scope replace in Step 2 won't touch these; this step just confirms that.

- [ ] **Step 2: Replace the scope token across all tracked files**

Run (PowerShell-safe via Bash tool, git-tracked files only):

```bash
git ls-files -z | grep -zZ -v '^package-lock.json$' | \
  xargs -0 grep -lZ '@orbital-dominion/' | \
  xargs -0 sed -i 's|@orbital-dominion/|@orbital-dominion/|g'
```

This rewrites `@orbital-dominion/` → `@orbital-dominion/` in every tracked file except the lockfile (regenerated in Task 3).

- [ ] **Step 3: Verify zero scope-token matches remain**

Run:

```bash
grep -rn "@orbital-dominion/" --include=*.ts --include=*.json --include=*.md . | grep -v package-lock.json
```

Expected: no output (empty).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "refactor: rename npm scope @the-game to @orbital-dominion"
```

---

### Task 2: Targeted non-scope edits

**Files:**

- Modify: `package.json` (root, name field)
- Modify: `.gitignore:1`
- Modify: `CLAUDE.md:5` (prose title)

- [ ] **Step 1: Root package.json name**

Change:

```json
  "name": "the-game",
```

to:

```json
  "name": "orbital-dominion",
```

- [ ] **Step 2: .gitignore comment**

Change line 1:

```
# the-game
```

to:

```
# orbital-dominion
```

- [ ] **Step 3: CLAUDE.md prose title**

Change in the intro line:

```
**The Game** — a faction-based 1v1 RTS
```

to:

```
**Orbital Dominion** — a faction-based 1v1 RTS
```

- [ ] **Step 4: Confirm no stray non-path `the-game` remains**

Run:

```bash
grep -rni "the-game" --include=*.ts --include=*.json --include=*.md . | grep -v package-lock.json | grep -vi "development[\\/]the-game"
```

Expected: no output. Any remaining hit is either a folder path (allowed) or needs a follow-up edit.

- [ ] **Step 5: Commit**

```bash
git add package.json .gitignore CLAUDE.md
git commit -m "refactor: rename remaining the-game references to orbital-dominion"
```

---

### Task 3: Regenerate the lockfile

**Files:** `package-lock.json`

- [ ] **Step 1: Delete and regenerate**

Run:

```bash
rm package-lock.json && npm install
```

Expected: install succeeds; new `package-lock.json` references `@orbital-dominion/*` workspace names.

- [ ] **Step 2: Verify the lockfile is clean of the old scope**

Run:

```bash
grep -c "@orbital-dominion/" package-lock.json
```

Expected: `0`.

- [ ] **Step 3: Commit**

```bash
git add package-lock.json package.json
git commit -m "chore: regenerate lockfile for orbital-dominion scope"
```

---

### Task 4: Verify the build

- [ ] **Step 1: Typecheck**

Run: `npm run typecheck`
Expected: PASS, no errors.

- [ ] **Step 2: Test**

Run: `npm run test`
Expected: all suites PASS.

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: PASS, no errors.

If any step fails: the failure will reference an unresolved `@orbital-dominion/...` import or a workspace name mismatch — fix the offending file, re-run, and amend the relevant commit.

---

### Task 5: Rename the GitHub repo

- [ ] **Step 1: Confirm current remote**

Run: `gh repo view --json nameWithOwner -q .nameWithOwner`
Expected: prints the current `owner/the-game`.

- [ ] **Step 2: Rename**

Run: `gh repo rename orbital-dominion --yes`
Expected: GitHub renames the repo and updates the local `origin` remote URL.

- [ ] **Step 3: Verify remote**

Run: `git remote -v`
Expected: `origin` now points at `.../orbital-dominion.git`.

---

## Verification (whole-plan)

- `npm run typecheck`, `npm run test`, `npm run lint` all pass.
- `grep -rn "@orbital-dominion/"` over `*.ts/*.json/*.md` returns nothing.
- `git remote -v` shows the `orbital-dominion` repo.
- Local folder `d:\development\the-game` intentionally unchanged.
