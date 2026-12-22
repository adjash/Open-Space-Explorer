// Relative paths, so the built `dist` folder can be hosted anywhere.
export default {
  base: "./",
  build: { chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  test: {
    include: ["tests/**/*.test.js"],
    testTimeout: 30000,
    hookTimeout: 60000,
  },
};
