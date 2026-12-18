import { build } from 'vite'

// Each lazy loader fetches a single standalone module. Only the first build
// clears the shared output directory. Static files are copied afterwards.
for (const [index, engine] of ['mermaid', 'katex'].entries()) {
  await build({
    configFile: false,
    build: {
      outDir: 'dist/assets',
      emptyOutDir: index === 0,
      target: 'es2022',
      lib: {
        entry: `src/dsh-bindings/client/${engine}-entry.ts`,
        formats: ['es'],
        fileName: () => `${engine}.mjs`,
      },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  })
}
