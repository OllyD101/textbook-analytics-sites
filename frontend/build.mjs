// Concatenates frontend/src/* (sorted by file name) into docs/index.html.
// `node frontend/build.mjs --check` exits 1 if docs/index.html is out of date.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'frontend', 'src');
const out = path.join(root, 'docs', 'index.html');
const files = fs.readdirSync(srcDir).sort();
const built = files.map(f => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('');

if (process.argv.includes('--check')) {
  const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (current !== built) {
    console.error('docs/index.html is out of date. Edit frontend/src/* and run: npm run build');
    process.exit(1);
  }
  console.log(`docs/index.html matches frontend/src (${files.length} parts)`);
} else {
  fs.writeFileSync(out, built);
  console.log(`Wrote docs/index.html from ${files.length} parts`);
}
