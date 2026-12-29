// Joins frontend/src/* (sorted by file name) and compresses the result into docs/index.html and docs/app.js: comments and spare
// spaces go, names stay (buttons in the page call functions by name). Never edit docs/index.html itself.
// `node frontend/build.mjs --check` exits 1 if docs/index.html is out of date.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'frontend', 'src');
const out = path.join(root, 'docs', 'index.html');
const files = fs.readdirSync(srcDir).sort();
// What Home needs goes in the page itself; every other .js file goes in docs/app.js, which follows it (098-two-parts.js). A new file is in
// the second part unless it's added here. test_two_parts.py says if Home starts needing something from the second part.
const HOME = new Set(['098', '100', '106', '109', '112', '113', '118', '121', '124', '125', '126', '127', '130', '151', '187', '190', '199', '205', '217', '226', '229', '236', '238',
  '241', '247', '250', '253', '254', '256', '259', '265', '271', '274', '280', '283', '304', '307', '310', '316', '327', '328', '331', '343', '352', '367', '376', '379', '382']);
const inPage = f => !f.endsWith('.js') || HOME.has(f.slice(0, 3));
const read = f => fs.readFileSync(path.join(srcDir, f), 'utf8');
const small = (code, options) => transformSync(code, { charset: 'utf8', legalComments: 'none', ...options }).code.trim();
const more = small(files.filter(f => !inPage(f)).map(read).join('') + '\nmoreReady();', { loader: 'js', minifyWhitespace: true });
const v = crypto.createHash('sha256').update(more).digest('hex').slice(0, 10);   // the page and app.js must be from the same build
const app = `if(MORE.v!=="${v}"){moreStale();throw new Error("app.js is from another update")}\n${more}\n`;
const built = files.filter(inPage).map(read).join('').replace(/__APP__/g, v)
  .replace(/(<style>)([^]*?)(<\/style>)/g, (all, a, css, z) => a + small(css, { loader: 'css', minify: true }) + z)
  .replace(/(<script>)([^]*?)(<\/script>)/g, (all, a, js, z) => a + small(js, { loader: 'js', minifyWhitespace: true }) + z);
const outputs = [[out, built], [path.join(root, 'docs', 'app.js'), app]];

if (process.argv.includes('--check')) {
  for (const [file, text] of outputs) if ((fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '') !== text) {
    console.error(`docs/${path.basename(file)} is out of date. Edit frontend/src/* and run: npm run build`);
    process.exit(1);
  }
  console.log(`docs/index.html and docs/app.js match frontend/src (${files.length} parts)`);
} else {
  for (const [file, text] of outputs) fs.writeFileSync(file, text);
  console.log(`Wrote docs/index.html and docs/app.js from ${files.length} parts`);
}
