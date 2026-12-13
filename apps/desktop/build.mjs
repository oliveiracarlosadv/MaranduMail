// Empacota o processo principal e o preload (TypeScript → JavaScript) com esbuild.
import { build } from 'esbuild';
import { rmSync } from 'node:fs';
import { stdout } from 'node:process';

rmSync('dist', { recursive: true, force: true });
const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  sourcemap: false,
  minify: true,
  legalComments: 'none',
};
await build({ ...common, entryPoints: ['src/main.ts'], outfile: 'dist/main.js' });
await build({ ...common, entryPoints: ['src/preload.ts'], outfile: 'dist/preload.js' });
stdout.write('Processo principal pronto em dist/\n');
