import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['hf-favicon.svg', 'fonts/NotoSansSC-VF.ttf'],
      manifest: {
        name: '好蛙报价系统',
        short_name: '好蛙报价',
        description: '离线优先的报价编排、版本管理与导出工具',
        lang: 'zh-CN',
        start_url: '.',
        display: 'standalone',
        background_color: '#edf1ed',
        theme_color: '#15734b',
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
        globPatterns: ['**/*.{js,css,html,svg,png,ttf}'],
        maximumFileSizeToCacheInBytes: 24 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ],
})
