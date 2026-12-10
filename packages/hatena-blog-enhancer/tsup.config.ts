import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: {
      index: 'src/index.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    clean: true,
  },
  {
    entry: {
      'hatena-blog-enhancer': 'src/browser.ts',
    },
    format: ['iife'],
    globalName: 'HatenaBlogEnhancer',
    minify: true,
    sourcemap: true,
    outExtension: () => ({ js: '.js' }),
  },
]);
