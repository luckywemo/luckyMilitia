// LuckyMilitia — Vite config
// `npm run dev` serves index.html on http://localhost:5173
// game.js and three.min.js are classic (non-module) scripts, so Vite can't bundle them;
// copyStatic puts them and assets/ into dist/ unchanged after `npm run build`.
import { defineConfig } from 'vite'
import { cpSync } from 'node:fs'

const copyStatic = {
  name: 'copy-static',
  apply: 'build',
  closeBundle() {
    for (const p of ['src/game.js', 'src/assetcache.js', 'ws.config.js', 'sw.js', 'manifest.webmanifest', 'vendor', 'assets']) cpSync(p, 'dist/' + p, { recursive: true })
  }
}

export default defineConfig({
  plugins: [copyStatic],
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true }
})
