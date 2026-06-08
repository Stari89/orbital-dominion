# ESLint + Prettier Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make linting and formatting real and CI-gated — a working ESLint 9 flat config with strict type-aware rules, Prettier, import sorting, machine-enforced determinism guardrails, a pre-commit hook, and a clean lint-passing tree.

**Architecture:** Single root `eslint.config.js` built with `tseslint.config()`, composing file-glob-scoped blocks. Type-aware rules (`strictTypeChecked` + `stylisticTypeChecked`) apply to `packages/*/src/**` via `projectService`; tests and config files get non-type-aware linting via `disableTypeChecked` (they live outside every package's `tsconfig.json`, which only includes `src/**`). Prettier owns formatting; `eslint-config-prettier` defers ESLint to it.

**Tech Stack:** ESLint 9, `typescript-eslint` v8, Prettier 3, `eslint-plugin-simple-import-sort`, `eslint-plugin-unused-imports`, `globals`, husky 9, lint-staged.

**Spec:** `docs/superpowers/specs/2026-06-08-eslint-prettier-tooling-design.md`

**Note on a spec refinement:** The approved spec implied type-aware linting on test files. Because no package `tsconfig.json` includes `tests/**` (and `shared` is `composite` with `rootDir: "src"`, so tests cannot be added without breaking declaration emit), tests and config files are linted **without** type-aware rules. Type-aware coverage is `packages/*/src/**`. This is the only deviation from the spec.

---

## File Structure

| File                        | Responsibility                                     | Action |
| --------------------------- | -------------------------------------------------- | ------ |
| `package.json` (root)       | Deps + lint/format scripts + lint-staged + prepare | Modify |
| `eslint.config.js` (root)   | The entire flat config                             | Create |
| `prettier.config.js` (root) | Prettier options                                   | Create |
| `.prettierignore` (root)    | Paths Prettier skips                               | Create |
| `.editorconfig` (root)      | Editor defaults                                    | Create |
| `.husky/pre-commit`         | Runs lint-staged                                   | Create |
| `.github/workflows/ci.yml`  | Add `lint` job                                     | Modify |
| Various `packages/*/src/**` | Fix violations surfaced by the new config          | Modify |

---

## Task 1: Dependencies

**Files:**

- Modify: `package.json` (root) — `devDependencies`

- [ ] **Step 1: Replace lint devDependencies**

In root `package.json`, **remove** `@typescript-eslint/eslint-plugin` and `@typescript-eslint/parser` (superseded by the unified `typescript-eslint` package), and set `devDependencies` to include:

```jsonc
"devDependencies": {
  "@eslint/js": "^9.0.0",
  "eslint": "^9.0.0",
  "eslint-config-prettier": "^9.1.0",
  "eslint-plugin-simple-import-sort": "^12.1.0",
  "eslint-plugin-unused-imports": "^4.1.0",
  "globals": "^15.0.0",
  "husky": "^9.1.0",
  "lint-staged": "^15.2.0",
  "prettier": "^3.3.0",
  "typescript": "^5.5.0",
  "typescript-eslint": "^8.0.0",
  "vitest": "^3.0.0"
}
```

- [ ] **Step 2: Install**

Run: `npm install`
Expected: installs without error; `node_modules/typescript-eslint` and `node_modules/prettier` exist.

- [ ] **Step 3: Sanity-check the binaries resolve**

Run: `npx eslint --version && npx prettier --version`
Expected: ESLint `9.x`, Prettier `3.x`.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add eslint flat-config + prettier toolchain deps"
```

---

## Task 2: Prettier + EditorConfig

**Files:**

- Create: `prettier.config.js`, `.prettierignore`, `.editorconfig`
- Modify: `package.json` (root) — add `format` / `format:check` scripts

- [ ] **Step 1: Create `prettier.config.js`**

```js
/** @type {import('prettier').Config} */
export default {
  singleQuote: true,
  semi: true,
  trailingComma: 'all',
  printWidth: 120,
};
```

- [ ] **Step 2: Create `.prettierignore`**

```
dist
node_modules
.claude
package-lock.json
**/*.d.ts
coverage
```

- [ ] **Step 3: Create `.editorconfig`**

```ini
root = true

[*]
indent_style = space
indent_size = 2
end_of_line = lf
charset = utf-8
trim_trailing_whitespace = true
insert_final_newline = true
```

- [ ] **Step 4: Add format scripts** to root `package.json` `scripts`:

```jsonc
"format": "prettier --write .",
"format:check": "prettier --check ."
```

- [ ] **Step 5: Format the whole codebase**

Run: `npm run format`
Expected: Prettier rewrites files to match config (formatting churn across `packages/`, `docs/`, workflow YAML).

- [ ] **Step 6: Verify clean**

Run: `npm run format:check`
Expected: `All matched files use Prettier code style!`, exit 0.

- [ ] **Step 7: Confirm tests still pass** (formatting must not change behavior)

Run: `npm test`
Expected: 82 passing.

- [ ] **Step 8: Commit**

```bash
git add prettier.config.js .prettierignore .editorconfig package.json
git add -A packages docs .github
git commit -m "chore: add Prettier config and format codebase"
```

---

## Task 3: ESLint flat config + autofix

**Files:**

- Create: `eslint.config.js` (root)
- Modify: `package.json` (root) — `lint` / `lint:fix` scripts

This task lands the config and applies mechanical autofixes (import sorting, unused-import removal, nullish/optional-chain rewrites). Remaining hand-fixes are Task 4. The **determinism block is intentionally added later** (Task 5).

- [ ] **Step 1: Create `eslint.config.js`**

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // 1. Global ignores
  {
    ignores: ['**/dist/**', '**/node_modules/**', '.claude/**', '**/*.d.ts', '**/coverage/**'],
  },

  // 2. ESLint core recommended (all JS/TS)
  js.configs.recommended,

  // 3. Type-aware strict rules — source only (tests/configs are outside any tsconfig)
  {
    files: ['packages/*/src/**/*.ts'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // The codebase deliberately interpolates numbers in template strings.
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },

  // 4. Non-type-aware TS rules for tests + config files
  {
    files: ['**/tests/**/*.ts', '**/*.config.{ts,js}'],
    extends: [tseslint.configs.recommended],
  },

  // 5. Plugins + project-wide rule tweaks (all JS/TS)
  {
    files: ['**/*.{ts,js}'],
    plugins: {
      'simple-import-sort': simpleImportSort,
      'unused-imports': unusedImports,
    },
    rules: {
      // Documented convention: `!` on typed-array reads under noUncheckedIndexedAccess.
      '@typescript-eslint/no-non-null-assertion': 'off',
      // unused-imports owns unused detection (auto-removes dead imports).
      '@typescript-eslint/no-unused-vars': 'off',
      'no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
    },
  },

  // 6. Per-package globals
  {
    files: ['packages/server/**/*.ts'],
    languageOptions: { globals: { ...globals.node, Bun: 'readonly' } },
  },
  {
    files: ['packages/client/**/*.ts'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['packages/shared/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },

  // 7. Prettier compatibility — MUST be last (turns off all formatting rules)
  prettier,
);
```

- [ ] **Step 2: Update lint scripts** in root `package.json`:

```jsonc
"lint": "eslint .",
"lint:fix": "eslint . --fix"
```

- [ ] **Step 3: Confirm the config loads (no crash)**

Run: `npx eslint . --max-warnings=99999 || true`
Expected: ESLint runs and prints lint **findings** (not a config/parse crash). If it errors with `parserOptions.project`/`projectService` "file not included", a glob is wrong — fix before continuing. Seeing rule violations here is expected and fine.

- [ ] **Step 4: Apply autofixes**

Run: `npm run lint:fix || true`
Expected: imports get sorted, dead imports removed, `??`/`?.` rewrites applied. Remaining errors are non-autofixable (handled in Task 4).

- [ ] **Step 5: Verify tests still pass**

Run: `npm test`
Expected: 82 passing (autofixes must not change behavior).

- [ ] **Step 6: Commit the config + autofixes**

```bash
git add eslint.config.js package.json
git add -A packages
git commit -m "chore: add ESLint flat config and apply autofixes"
```

---

## Task 4: Drive lint to zero

**Files:**

- Modify: whichever `packages/*/src/**/*.ts` files ESLint reports.

Goal: `npm run lint` exits 0 with zero errors and zero warnings.

- [ ] **Step 1: List remaining violations grouped by rule**

Run: `npx eslint . -f stylish`
Expected: a list of `@typescript-eslint/*` errors. With `strictTypeChecked` on this codebase the likely rules are below — apply the matching fix pattern to each occurrence.

- [ ] **Step 2: Fix `@typescript-eslint/no-floating-promises`**

A promise is used without handling. Pick the correct one:

```ts
// fire-and-forget is intentional:
void broadcast(state);
// otherwise await it:
await broadcast(state);
```

- [ ] **Step 3: Fix `@typescript-eslint/no-misused-promises`**

Commonly an `async` callback passed where `void` is expected (e.g. `setInterval`). Wrap it:

```ts
// before: setInterval(async () => { await tick(); }, MS)
setInterval(() => {
  void tick();
}, MS);
```

- [ ] **Step 4: Fix `no-unsafe-*` (`no-unsafe-assignment` / `-member-access` / `-argument`)**

Typically from `JSON.parse` / inbound WS payloads typed `any`. Narrow at the boundary with a typed parse + guard, e.g.:

```ts
const raw: unknown = JSON.parse(data);
function isClientMessage(v: unknown): v is ClientMessage {
  return typeof v === 'object' && v !== null && 'type' in v;
}
if (!isClientMessage(raw)) return;
const msg = raw; // now typed
```

- [ ] **Step 5: Fix `@typescript-eslint/no-unnecessary-condition` and `prefer-nullish-coalescing`**

Most are autofixed. For any remainder, remove the provably-always-true check, or if it guards a `noUncheckedIndexedAccess` array read, keep the value in a `const` first:

```ts
const body = sim.bodies[i];
if (body === undefined) continue;
body.x += body.vx * dt;
```

- [ ] **Step 6: Last-resort rule adjustment (only for intentional, documented patterns)**

If a rule fights an intentional pattern repeatedly across the codebase (not a one-off), turn the **rule** off in `eslint.config.js` with an explanatory comment rather than scattering inline disables. For a genuine one-off, use a commented inline disable:

```ts
// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Pixi typings return any here
const sprite = container.getChildByName('x');
```

- [ ] **Step 7: Re-run until clean**

Run: `npm run lint`
Expected: exit 0, no errors, no warnings.

- [ ] **Step 8: Re-run typecheck + tests**

Run: `npm run typecheck && npm test`
Expected: typecheck passes; 82 tests passing.

- [ ] **Step 9: Commit**

```bash
git add -A packages eslint.config.js
git commit -m "fix: resolve strict type-aware lint violations"
```

---

## Task 5: Determinism guardrails

**Files:**

- Modify: `eslint.config.js` — add a determinism block before the Prettier block.

- [ ] **Step 1: Add the determinism block** to `eslint.config.js`, immediately before block 7 (`prettier`):

```js
  // 6b. Determinism guardrails for simulation/combat code
  {
    files: ['packages/shared/src/physics/**/*.ts', 'packages/shared/src/ecs/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: 'Math.random() is nondeterministic in sim code. Thread randomness through explicit seeded state.',
        },
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: 'Date.now() reads wall-clock time. Sim code must be deterministic — use the tick/sim clock.',
        },
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'new Date() reads wall-clock time. Sim code must be deterministic — use the tick/sim clock.',
        },
        {
          selector: "ForOfStatement[right.callee.property.name=/^(keys|values|entries)$/]",
          message: 'Iterating Map/Set .keys()/.values()/.entries() risks iteration-order nondeterminism in sim code. Iterate a fixed-order array instead.',
        },
      ],
    },
  },
```

- [ ] **Step 2: Verify NO false positives on current sim code**

Run: `npm run lint`
Expected: exit 0. If the block flags a legitimate existing use, narrow the offending selector or add a commented inline disable explaining why that use is deterministic — then re-run to green.

- [ ] **Step 3: Prove the rule actually fires (scratch check)**

Temporarily add `const r = Math.random();` to `packages/shared/src/physics/gravity.ts`, then:

Run: `npx eslint packages/shared/src/physics/gravity.ts`
Expected: error `Math.random() is nondeterministic in sim code...`

- [ ] **Step 4: Revert the scratch change**

Run: `git checkout packages/shared/src/physics/gravity.ts`
Expected: file restored; `npm run lint` exits 0 again.

- [ ] **Step 5: Commit**

```bash
git add eslint.config.js
git commit -m "chore: enforce determinism guardrails in sim/combat code via lint"
```

---

## Task 6: Pre-commit hook (husky + lint-staged)

**Files:**

- Create: `.husky/pre-commit`
- Modify: `package.json` (root) — `prepare` script + `lint-staged` config

- [ ] **Step 1: Add `prepare` script and `lint-staged` config** to root `package.json`:

```jsonc
"scripts": {
  // ...existing...
  "prepare": "husky"
},
"lint-staged": {
  "*.ts": ["eslint --fix"],
  "*.{ts,json,md,yml,yaml}": ["prettier --write"]
}
```

- [ ] **Step 2: Initialise husky**

Run: `npx husky init`
Expected: creates `.husky/` and a sample `.husky/pre-commit`; adds nothing else we need to keep.

- [ ] **Step 3: Set `.husky/pre-commit` contents**

```sh
npx lint-staged
```

- [ ] **Step 4: Verify the hook fixes a staged file**

```bash
# introduce a formatting violation in a throwaway spot
printf '\nconst   x=1;\n' >> packages/shared/src/index.ts
git add packages/shared/src/index.ts
git commit -m "test: verify pre-commit hook"
```

Expected: lint-staged runs, reformats/fixes the staged file; commit succeeds with the file already cleaned (no `const   x=1;` left).

- [ ] **Step 5: Undo the throwaway commit and change**

```bash
git reset --soft HEAD~1
git checkout packages/shared/src/index.ts
git restore --staged packages/shared/src/index.ts
```

Expected: `git status` clean except staged tooling files; `npm run lint` exits 0.

- [ ] **Step 6: Commit the hook setup**

```bash
git add package.json .husky/pre-commit
git commit -m "chore: add husky pre-commit running lint-staged"
```

---

## Task 7: CI lint gate

**Files:**

- Modify: `.github/workflows/ci.yml` — add a `lint` job.

- [ ] **Step 1: Add a `lint` job** alongside the existing `verify` job (same indentation level, under `jobs:`):

```yaml
lint:
  name: lint & format
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4

    - uses: actions/setup-node@v4
      with:
        node-version: 24
        cache: npm

    - name: Install dependencies
      run: npm ci

    - name: Lint
      run: npm run lint

    - name: Format check
      run: npm run format:check
```

- [ ] **Step 2: Validate YAML locally**

Run: `npx js-yaml .github/workflows/ci.yml > /dev/null && echo OK`
Expected: `OK` (no parse error). If `js-yaml` isn't available, visually confirm indentation matches the existing `verify` job.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: gate on lint and format:check"
```

---

## Task 8: Final verification

- [ ] **Step 1: Full clean-tree check**

Run each, all must pass:

```bash
npm run lint          # exit 0, 0 errors, 0 warnings
npm run format:check  # exit 0
npm run typecheck     # passes
npm test              # 82 passing
```

- [ ] **Step 2: Confirm working tree is clean**

Run: `git status`
Expected: `nothing to commit, working tree clean`.

- [ ] **Step 3: Review the full diff against master**

Run: `git log --oneline master..HEAD`
Expected: the chore commits from Tasks 1–7 (plus the design doc commit). No stray throwaway commits.

---

## Self-Review (completed during planning)

- **Spec coverage:** deps (T1), Prettier+editorconfig (T2), flat config blocks 1–9 (T3/T5), determinism (T5), violation fixes (T4), husky/lint-staged (T6), CI (T7), verification (T8). All spec sections mapped.
- **Deviation:** tests/config files are non-type-aware (documented above) — the only departure from the spec, forced by tsconfig `include` scoping.
- **Type consistency:** script names (`lint`, `lint:fix`, `format`, `format:check`, `prepare`), config block file globs, and rule names are consistent across tasks.
- **Placeholder scan:** no TBD/TODO; every code step shows real content. Hand-fixes in T4 are pattern-based by necessity (exact violations are runtime output) but each pattern is concrete.
