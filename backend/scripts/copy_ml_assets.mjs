// Copies model files the server reads from disk at runtime into dist/ (run after the esbuild bundle).
import { copyFileSync, existsSync } from 'node:fs';

for (const f of ['semanticVectors.json']) {
  if (existsSync(`src/ml/${f}`)) { copyFileSync(`src/ml/${f}`, `dist/${f}`); console.log(`copied ${f}`); }
  else console.log(`${f} not built yet — skipped`);
}
