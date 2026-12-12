import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Agent worktrees live inside the repo folder; never pick up their tests.
    // server/ has its own package.json and runs its own tests (cd server && npm test).
    exclude: [...configDefaults.exclude, '.claude/**', 'server/**'],
  },
});
