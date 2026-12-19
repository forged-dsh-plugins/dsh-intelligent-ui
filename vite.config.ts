import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// The Harness page requests the Client bundle by package name, so the module id
// must follow package.json instead of being spelled out here.
const PLUGIN_ID: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).name

/**
 * Wraps the built chunk in the loader envelope the Harness page expects, so
 * `dist/client/client.js` is the only file the page has to fetch.
 */
function harnessModule(): Plugin {
  return {
    name: 'dsh-harness-module',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const chunk = Object.values(bundle).find(entry => entry.type === 'chunk' && entry.isEntry)
      if (!chunk || chunk.type !== 'chunk') throw new Error(`${PLUGIN_ID}: no entry chunk produced`)
      chunk.code = [
        'window.__ModuleLoader__.load({',
        `  id: ${JSON.stringify(PLUGIN_ID)},`,
        '  factory(require) {',
        "    'use strict'",
        '    var module = { exports: {} }',
        '    var exports = module.exports',
        chunk.code,
        '    return module.exports',
        '  },',
        '})',
        '',
      ].join('\n')
    },
  }
}

export default defineConfig({
  plugins: [harnessModule()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    target: 'es2022',
    minify: true,
    lib: {
      entry: 'src/dsh-bindings/client/index.tsx',
      formats: ['cjs'],
      fileName: () => 'client.js',
    },
    rollupOptions: {
      external: ['react', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives'],
      output: {
        // Mermaid lazy-loads one renderer per diagram type. The plugin loader
        // fetches a single client file, so every dynamic import is inlined.
        inlineDynamicImports: true,
      },
    },
  },
})
