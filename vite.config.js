import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  server: {
    host: true, // bind 0.0.0.0 so the reverse proxy can reach the dev server
    allowedHosts: ['ar.cobblestonecloud.com', 'localhost'], // bare hostname, no scheme
    // HMR over a TLS-terminating proxy on 443. Drop this block if you also
    // access the dev server directly at http://localhost:5173.
    hmr: { host: 'ar.cobblestonecloud.com', protocol: 'wss', clientPort: 443 },
  },
  // `vite preview` (serving the built app) enforces the same host check.
  preview: {
    host: true,
    allowedHosts: ['ar.cobblestonecloud.com', 'localhost'],
  },
})
