import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    ssr: 'worker/index.ts',
    outDir: 'dist-worker',
    emptyOutDir: true,
    target: 'es2023',
    minify: false,
    rollupOptions: {
      output: {
        format: 'es',
        entryFileNames: 'worker.js',
      },
    },
  },
})
