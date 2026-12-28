import { build, context } from 'esbuild';
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true }); cpSync('src/index.html', 'dist/index.html');
// TOUCHLINE_SERVER is the address of the internet server, for example wss://play.example.com. Empty until one is online.
const o = { entryPoints: { game: 'src/main.js' }, bundle: true, format: 'iife', target: 'chrome90', outdir: 'dist', minify: true, define: { SERVER: JSON.stringify(process.env.TOUCHLINE_SERVER || '') } };
const css = { entryPoints: ['src/game.css'], bundle: true, minify: true, outdir: 'dist', loader: { '.woff2': 'dataurl' } };
if (process.argv.includes('--serve')) { const w = await context(css); await w.watch(); const c = await context(o); await c.watch(); const { startServer } = await import('./server/server.mjs'); const s = await startServer({ port: +(process.env.PORT || 5190) }); console.log('http://localhost:' + s.port); } else { await build(css); await build(o); }
