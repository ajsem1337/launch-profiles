import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['.millennium/**', 'dist/**'] },
  ...tseslint.configs.recommended,
);
