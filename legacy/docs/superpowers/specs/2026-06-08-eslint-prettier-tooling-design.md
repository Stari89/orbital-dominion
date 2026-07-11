# ESLint + Prettier tooling — design

**Date:** 2026-06-08
**Branch:** `chore/eslint-flat-config`
**Status:** Approved (design)

## Problem

The repo has a `lint` script (`eslint packages/*/src/`) and ESLint 9 + `@typescript-eslint` 8
devDependencies, but **no `eslint.config.js`**. ESLint 9 requires a flat config, so `npm run lint`
fails immediately. There is no Prettier config, no formatting story, no pre-commit hook, and no lint
step in CI. Linting is scaffolding-only and non-functional.

This branch makes linting and formatting real, with the full toolchain ("all bells and whistles"):
strict type-aware linting, Prettier, import sorting, machine-enforced determinism guardrails,
pre-commit hooks, and a CI gate — landing a clean, lint-passing tree.

## Goals

- `npm run lint` and `npm run format:check` pass on a fully clean tree.
- Type-aware linting at the strictest practical level across all three packages.
- The determinism conventions in `CLAUDE.md` become machine-enforced for sim/combat code.
- Pre-commit hook auto-fixes staged files; CI gates on lint + format.
- All existing violations fixed in this branch; `npm test` stays green throughout.

## Non-goals

- No per-package `eslint-config` workspace package (single root config — see Approach A below).
- No `eslint-plugin-prettier` (running Prettier as a lint rule is slow/noisy; Prettier runs
  standalone, ESLint defers formatting to it via `eslint-config-prettier`).
- No seeded-PRNG infrastructure — that is separate work. This branch only _bans_ nondeterministic
  primitives in sim code; it does not provide a replacement.

## Approach

**Single root flat config (Approach A).** One `eslint.config.js` at the repo root, built with
`tseslint.config()` composing file-glob-scoped blocks. Type information comes from
`projectService: true`, which auto-resolves each package's `tsconfig.json` — no manual `project`
arrays, and it handles the per-package environment differences (Bun / browser / Node) cleanly.

Rejected alternatives:

- **Shared `@orbital-dominion/eslint-config` package + per-package configs** — maximally modular but adds a
  4th workspace and 3 extra config files for a 3-package repo that shares one ruleset. YAGNI.
- **Root config without type-awareness** — rejected; we want `strictTypeChecked`.

## Dependencies

Added to root `devDependencies`:

| Package                            | Purpose                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript-eslint`                | Unified v8 package (parser + plugin + `config()` helper). **Replaces** the existing `@typescript-eslint/eslint-plugin` and `@typescript-eslint/parser` deps, which are removed. |
| `prettier`                         | Formatter.                                                                                                                                                                      |
| `eslint-config-prettier`           | Turns off all ESLint formatting rules so Prettier owns formatting.                                                                                                              |
| `eslint-plugin-simple-import-sort` | Deterministic import/export ordering.                                                                                                                                           |
| `eslint-plugin-unused-imports`     | Auto-removes dead imports; provides the unused-vars rule.                                                                                                                       |
| `globals`                          | Bun / browser / node global sets for `languageOptions.globals`.                                                                                                                 |
| `husky`                            | Git hooks.                                                                                                                                                                      |
| `lint-staged`                      | Run fixers on staged files only.                                                                                                                                                |

## ESLint config — `eslint.config.js` (root)

Composed via `tseslint.config(...)`, blocks in order:

1. **Ignores** — `dist/`, `node_modules/`, `.claude/`, `**/*.d.ts`, `coverage/`.
2. **Base** (`**/*.ts`) — extends `eslint.configs.recommended`,
   `tseslint.configs.strictTypeChecked`, `tseslint.configs.stylisticTypeChecked`, then
   `eslint-config-prettier` **last**. `languageOptions.parserOptions.projectService = true` and
   `tsconfigRootDir`. Registers `simple-import-sort` and `unused-imports` plugins.
3. **Project-wide rule tweaks:**
   - `@typescript-eslint/no-non-null-assertion: 'off'` — the codebase deliberately uses `!` on
     typed-array reads (documented in `CLAUDE.md`).
   - `unused-imports/no-unused-imports: 'error'`; `unused-imports/no-unused-vars: ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]`; disable the base `@typescript-eslint/no-unused-vars`.
   - `simple-import-sort/imports: 'error'`, `simple-import-sort/exports: 'error'`.
   - `@typescript-eslint/restrict-template-expressions: ['error', { allowNumber: true }]` — sim code
     interpolates numbers freely.
4. **Server** (`packages/server/**/*.ts`) — `globals.node` + `{ Bun: 'readonly' }`.
5. **Client** (`packages/client/**/*.ts`) — `globals.browser`.
6. **Shared** (`packages/shared/**/*.ts`) — `globals.node`.
7. **Determinism** (`packages/shared/src/physics/**`, `packages/shared/src/ecs/**`) — see below.
8. **Tests** (`**/tests/**/*.ts`) — relax `@typescript-eslint/no-unsafe-*` and
   `no-magic-numbers`-style rules for fixtures. Kept minimal.
9. **Config files** (`*.config.{ts,js}`, `eslint.config.js`, `prettier.config.js`) — handled by
   `projectService`'s `allowDefaultProject` so non-project files don't error under type-aware
   linting.

### Determinism guardrails (block 7)

Scoped to `packages/shared/src/physics/**` and `packages/shared/src/ecs/**`, severity `error`:

- **`no-restricted-globals`** / **`no-restricted-syntax`** banning `Math.random()` — message points to
  the seeded-PRNG requirement.
- **`no-restricted-syntax`** banning `Date.now()` and `new Date()` — sim must not read wall-clock.
- **`no-restricted-syntax`** banning iteration over `Map`/`Set` (`.keys()`/`.values()`/`.entries()`
  in `for..of`, and `for..of` directly over a `Map`/`Set`) — iteration-order nondeterminism. This is
  a best-effort AST-selector heuristic, not a type-aware check.

These are verified against current sim code to confirm zero false positives. If a legitimate use
exists, the selector is narrowed or a justified inline `eslint-disable` with a comment is added.

## Prettier + EditorConfig

- `prettier.config.js`: `{ singleQuote: true, semi: true, trailingComma: 'all', printWidth: 120 }` —
  matches the existing 2-space / single-quote / semicolon / trailing-comma style; `printWidth: 120`
  accommodates the long `addBody(...)` setup lines in `match.ts` with minimal churn.
- `.prettierignore`: `dist`, `node_modules`, `.claude`, `package-lock.json`, `*.d.ts`, coverage.
- `.editorconfig`: 2-space indent, LF, UTF-8, final newline, trim trailing whitespace.

## Scripts (root `package.json`)

| Script         | Command              |
| -------------- | -------------------- |
| `lint`         | `eslint .`           |
| `lint:fix`     | `eslint . --fix`     |
| `format`       | `prettier --write .` |
| `format:check` | `prettier --check .` |

(The existing `lint` value `eslint packages/*/src/` is replaced by `eslint .`; the flat config's
`ignores` block scopes what actually gets linted.)

## Git hooks

- `husky` initialised; `package.json` `prepare` script runs `husky`.
- `.husky/pre-commit` runs `npx lint-staged`.
- `lint-staged` config: `"*.ts": ["eslint --fix"]`, `"*.{ts,json,md,yml}": ["prettier --write"]`.

## CI

Add a `lint` job to `.github/workflows/ci.yml`, parallel to the existing `verify` (typecheck/test)
job: checkout → setup-node 24 (npm cache) → `npm ci` → `npm run lint` → `npm run format:check`.

## Fixing existing violations

1. Run `eslint . --fix` and `prettier --write .` for mechanical fixes (import sorting, formatting).
2. Hand-fix remaining `strictTypeChecked` findings — expected: `no-floating-promises`,
   `no-unsafe-*`, `restrict-template-expressions`, `no-misused-promises`.
3. Where a rule fights an intentional, documented pattern, disable the **rule** in config (with a
   comment) rather than scattering inline disables. Inline disables only for genuine one-offs, always
   commented.
4. `npm test` must pass after fixes (82 tests currently green). `npm run typecheck` must still pass.

## Testing / verification

This is tooling, not runtime code, so verification is command-based:

- `npm run lint` → exit 0, zero errors/warnings.
- `npm run format:check` → exit 0.
- `npm run typecheck` → passes.
- `npm test` → 82 passing.
- Determinism rules verified by a scratch check: introducing `Math.random()` into a sim file
  triggers the rule (and is then reverted).
- Pre-commit hook verified by staging a deliberately mis-formatted file and confirming it is fixed.

## Risks

- **`strictTypeChecked` may surface a large number of violations.** Mitigated by autofix-first, then
  config-level rule adjustments for intentional patterns. Scope is bounded by the existing small
  codebase.
- **Determinism AST selectors are heuristic** and could false-positive or miss cases. Verified
  against current code; treated as a guardrail, not a proof.
- **`projectService` + config files** can error if a file isn't in any tsconfig; handled by the
  config-files block / `allowDefaultProject`.
