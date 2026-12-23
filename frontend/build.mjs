// Joins frontend/src/* (sorted by file name) and compresses the result into docs/index.html: comments and spare
// spaces go, names stay (buttons in the page call functions by name). Never edit docs/index.html itself.
// `node frontend/build.mjs --check` exits 1 if docs/index.html is out of date.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'frontend', 'src');
const out = path.join(root, 'docs', 'index.html');
const files = fs.readdirSync(srcDir).sort();
const joined = files.map(f => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('');
const small = (code, options) => transformSync(code, { charset: 'utf8', legalComments: 'none', ...options }).code.trim();
const built = joined
  .replace(/(<style>)([^]*?)(<\/style>)/g, (all, a, css, z) => a + small(css, { loader: 'css', minify: true }) + z)
  .replace(/(<script>)([^]*?)(<\/script>)/g, (all, a, js, z) => a + small(js, { loader: 'js', minifyWhitespace: true }) + z);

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
