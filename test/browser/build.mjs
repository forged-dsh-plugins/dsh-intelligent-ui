import { build } from 'vite'

const pages = [
  { page: 'harness', name: 'GenuiHarness' },
  { page: 'chart', name: 'ChartHarness' },
  { page: 'controls', name: 'ControlsHarness' },
  { page: 'filetool', name: 'FileToolHarness' },
  { page: 'modebutton', name: 'ModeButtonHarness' },
]

for (const [index, { page, name }] of pages.entries()) {
  await build({
    configFile: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      outDir: 'test/browser/out',
      emptyOutDir: index === 0,
      target: 'es2022',
      lib: { entry: `test/browser/${page}.tsx`, formats: ['iife'], name, fileName: () => `${page}.js` },
    },
  })
}
