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

  // 7. Determinism guardrails for simulation/combat code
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
          // Over-approximation: this also matches Array#keys/values/entries (a fixed-order,
          // deterministic iteration). It's a syntactic heuristic — distinguishing Map/Set from
          // Array would require a type-aware custom rule. If it ever false-positives on an array,
          // bind to a const first or add a commented `eslint-disable-next-line no-restricted-syntax`.
          selector: 'ForOfStatement[right.callee.property.name=/^(keys|values|entries)$/]',
          message:
            'Iterating Map/Set .keys()/.values()/.entries() risks iteration-order nondeterminism in sim code. Iterate a fixed-order array instead.',
        },
      ],
    },
  },

  // 8. Prettier compatibility — MUST be last (turns off all formatting rules)
  prettier,
);
