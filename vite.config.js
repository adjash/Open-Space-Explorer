// Relative paths, so the built `dist` folder can be hosted anywhere.
export default ({ mode }) => ({
  base: "./",
  // its own cache, so `pnpm dev` and `pnpm test-world` can run at the same time
  cacheDir:
    mode === "test-world"
      ? "node_modules/.vite-test-world"
      : "node_modules/.vite",
  build: { chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  test: {
    include: ["tests/**/*.test.js"],
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
