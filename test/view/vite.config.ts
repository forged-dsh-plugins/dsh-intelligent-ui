import { defineConfig } from 'vite'

/** Test-only build: render tool views and genui cards to static markup. */
export default defineConfig({
  build: {
    outDir: 'test/view/out',
    emptyOutDir: true,
    ssr: true,
    target: 'es2022',
    minify: false,
    lib: { entry: 'test/view/entry.tsx', formats: ['es'] },
    rollupOptions: {
      output: { entryFileNames: 'view.mjs' },
      external: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime'],
    },
  },
})
