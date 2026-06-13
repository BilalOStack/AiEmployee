// WorkSphere AI — API ESLint flat config (eslint 9 + typescript-eslint 8).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Never lint build output or coverage reports.
  { ignores: ['dist', 'coverage', 'node_modules'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.ts'],
    rules: {
      // Underscore-prefixed identifiers are intentionally unused
      // (e.g. Express handlers: `(_req, res) => ...`).
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      // Runtime logging goes through winston. console.error/warn stay
      // allowed for pre-logger boot failures (config/env validation).
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  {
    // One-off CLI scripts (seeders, migrations) may print to stdout freely.
    files: ['src/scripts/**/*.ts', 'scripts/**/*.ts'],
    rules: {
      'no-console': 'off',
    },
  },
);
