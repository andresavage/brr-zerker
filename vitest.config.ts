import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Agent worktrees live inside the repo folder; never pick up their tests
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
});
