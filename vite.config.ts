import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

// `vite --host` (testing from a phone or another machine on the LAN) needs https: WebRTC and the
// crypto that multiplayer uses only work in a secure context, which plain http on a LAN IP is not.
// Plain `vite` stays on http://localhost, which browsers already treat as secure.
const lan = process.argv.includes('--host') || process.env.HTTPS === '1';

export default defineConfig({
  // Relative asset paths, so the build works both at / locally and under /brr-zerker/ on GitHub Pages
  base: './',
  plugins: lan ? [basicSsl()] : [],
});
