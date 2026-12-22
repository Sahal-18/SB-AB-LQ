import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // injectManifest: we write our own service worker, needed for push
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      devOptions: { enabled: true, type: 'module' },
      manifest: {
        id: '/',
        name: 'SlotBook',
        short_name: 'SlotBook',
        description: 'Book a slot and watch your place in the queue',
        start_url: '/',
        display: 'standalone',
        theme_color: '#0f766e',
        background_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'Book a slot', url: '/', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'My queue', url: '/queue', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Staff screen', url: '/staff', icons: [{ src: 'icon-192.png', sizes: '192x192' }] }
        ],
        screenshots: [
          { src: 'screen-narrow.png', sizes: '540x1170', type: 'image/png', form_factor: 'narrow', label: 'Book a slot' },
          { src: 'screen-wide.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'Staff screen' }
        ]
      }
    })
  ]
})
