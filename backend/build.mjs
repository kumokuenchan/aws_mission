import { build } from 'esbuild';
import { readdirSync } from 'fs';
import { join } from 'path';

const handlers = readdirSync('src/handlers')
  .filter(f => f.endsWith('.ts'))
  .map(f => join('src/handlers', f));

await build({
  entryPoints: handlers,
  outdir: 'dist/handlers',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  // AWS SDK v3 is included in Lambda Node.js 22 runtime — exclude to reduce bundle size
  external: [
    '@aws-sdk/*',
  ],
  sourcemap: false,
  minify: false,
});

console.log(`Bundled ${handlers.length} handlers → dist/handlers/`);
