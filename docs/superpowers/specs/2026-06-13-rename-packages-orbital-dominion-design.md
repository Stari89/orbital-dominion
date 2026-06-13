# Rename packages to Orbital Dominion

**Date:** 2026-06-13
**Status:** Approved (pending implementation)

## Problem

The project was scaffolded under the placeholder name `the-game` — the original
folder name. It now has a real name, **Orbital Dominion**. The npm scope
`@orbital-dominion/*` and assorted bare `the-game` references are stale and should be
updated for consistency across the whole repo.

## Decisions

| Question            | Decision                                 |
| ------------------- | ---------------------------------------- |
| New npm scope       | `@orbital-dominion/*`                    |
| Historical docs     | Update everything (specs/plans included) |
| Local folder rename | No — stays `d:\development\the-game`     |
| GitHub repo rename  | Yes — `gh repo rename orbital-dominion`  |

## Scope of change

Five workspace packages are renamed:

- `@orbital-dominion/shared` → `@orbital-dominion/shared`
- `@orbital-dominion/server` → `@orbital-dominion/server`
- `@orbital-dominion/client` → `@orbital-dominion/client`
- `@orbital-dominion/render` → `@orbital-dominion/render`
- `@orbital-dominion/viewer` → `@orbital-dominion/viewer`

The scope token `@orbital-dominion/` is unique (187 occurrences across 48 files):
package.json `name` fields, every cross-package import, and config/doc prose. A
global token replace is safe.

Additional bare references handled individually:

- Root `package.json`: `"name": "the-game"` → `"orbital-dominion"`
- `.gitignore`: comment `# the-game` → `# orbital-dominion`
- `CLAUDE.md`: prose title `**The Game**` → `**Orbital Dominion**` (matches the
  README, which is already titled "Orbital Dominion")

## Out of scope / left intact

- The local working-directory path `d:\development\the-game`. Any literal
  folder-path references in docs stay accurate and are **not** rewritten — only
  package/scope references change.
- No source logic, physics, ECS, or networking behavior changes. This is a
  naming refactor only.

## Implementation steps

1. Global replace `@orbital-dominion/` → `@orbital-dominion/` across all tracked files
   (src, tests, configs, docs). Scan for and preserve any literal
   `d:\development\the-game` folder-path references.
2. Targeted edits: root `package.json` name, `.gitignore` comment, `CLAUDE.md`
   title.
3. Regenerate the lockfile: delete `package-lock.json`, run `npm install` so the
   renamed workspace names resolve fresh.
4. Rename the GitHub repo: `gh repo rename orbital-dominion`.

## Verification

All must pass before the work is considered complete:

- `npm run typecheck`
- `npm run test`
- `npm run lint`

A clean grep for `@orbital-dominion/` (zero matches) and for non-path `the-game`
references confirms completeness.
