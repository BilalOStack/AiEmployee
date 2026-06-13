// WorkSphere AI — web ESLint flat config
// (eslint 9 + typescript-eslint 8 + react-hooks + react-refresh).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default tseslint.config(
  // Never lint build output or coverage reports.
  { ignores: ['dist', 'coverage', 'node_modules'] },

  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Vite HMR: components-only modules fast-refresh cleanly. Constant
      // exports (e.g. route paths) are allowed alongside components.
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      // Underscore-prefixed identifiers are intentionally unused.
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },

  {
    // shadcn/ui primitives export variants (cva) next to components by
    // design — exempt them from the fast-refresh constraint.
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
);
