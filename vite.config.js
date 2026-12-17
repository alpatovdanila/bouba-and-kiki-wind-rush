import { defineConfig } from 'vite'

// These modules change only when Three is upgraded. Keep them separately
// cacheable across edits to the level and the game shell.
export default defineConfig(({ mode }) => ({
  // Use a separate dependency cache so a development restart cannot
  // invalidate modules in the playtest tab. Keep watching for manual refresh.
  ...(mode === 'playtest'
    ? { server: { hmr: false, ws: false }, cacheDir: 'node_modules/.vite-playtest' }
    : {}),
  base: './',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-tsl', test: /three\.tsl\.js$/ },
            { name: 'three-gpu', test: /three\.webgpu\.js$/ },
          ],
        },
      },
    },
  },
}))
