import basicSsl from '@vitejs/plugin-basic-ssl';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// `vite --host` (testing from a phone or another machine on the LAN) needs https: WebRTC and the
// crypto that multiplayer uses only work in a secure context, which plain http on a LAN IP is not.
// Plain `vite` stays on http://localhost, which browsers already treat as secure.
const lan = process.argv.includes('--host') || process.env.HTTPS === '1';

/** Every file under `dir`, as paths relative to it with forward slashes. */
function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'));
}

/**
 * [pwa] Fills in the service worker (public/sw.js, copied to dist/sw.js) once the build is written: the files to
 * precache and a build id made from their contents, so any change to the game ships a new worker. Leaves out the
 * worker itself, source maps, dotfiles and presentation/ (which postbuild copies in afterwards anyway). index.html is
 * precached as "./", the URL the app is opened at.
 */
function serviceWorkerPrecache(): Plugin {
  let outDir = '';
  return {
    name: 'brr-sw-precache',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outDir)
        .filter((f) => f !== 'sw.js' && !f.startsWith('presentation/') && !f.endsWith('.map'))
        .filter((f) => !f.split('/').some((part) => part.startsWith('.')))
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const urls = files.map((f) => (f === 'index.html' ? './' : f));

      const swPath = join(outDir, 'sw.js');
      let sw = readFileSync(swPath, 'utf8');
      for (const [placeholder, value] of [
        ["const BUILD = 'dev';", `const BUILD = '${hash.digest('hex').slice(0, 12)}';`],
        ['const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(urls)};`],
      ]) {
        if (!sw.includes(placeholder)) throw new Error(`[pwa] sw.js is missing the placeholder: ${placeholder}`);
        sw = sw.replace(placeholder, () => value);
      }
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  // Relative asset paths, so the build works both at / locally and under /brr-zerker/ on GitHub Pages
  base: './',
  plugins: [...(lan ? [basicSsl()] : []), serviceWorkerPrecache()],
});
