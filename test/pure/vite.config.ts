import { defineConfig } from 'vite'

/** Test-only build: pure helpers as one ES module for `node --test`. */
export default defineConfig({
  build: {
    outDir: 'test/pure/out',
    emptyOutDir: true,
    target: 'es2022',
    minify: false,
    lib: { entry: 'test/pure/entry.ts', formats: ['es'], fileName: () => 'pure.mjs' },
  },
})
