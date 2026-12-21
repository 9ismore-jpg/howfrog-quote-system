import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'hf-favicon.svg',
        'brand/mark_lime.png',
        'brand/wordmark_dark.png',
        'brand/wordmark_white.png',
        'brand/wordmark_lime.png',
        'brand/script_dark.png',
        'brand/script_white.png',
      ],
      manifest: {
        name: 'HOWFROG 报价系统',
        short_name: 'HOWFROG 报价',
        description: '离线优先的报价编排、多版式 A4 预览与 PDF 导出系统',
        lang: 'zh-CN',
        start_url: '.',
        display: 'standalone',
        background_color: '#0d0d0c',
        theme_color: '#0d0d0c',
        icons: [
          {
            src: 'hf-favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        maximumFileSizeToCacheInBytes: 24 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ],
})
