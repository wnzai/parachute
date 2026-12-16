// Copy tesseract.js worker, wasm core and English + Chinese language data into
// public/ocr so OCR runs fully offline: no CDN, nothing leaves the browser.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const out = new URL('../public/ocr/', import.meta.url).pathname;
mkdirSync(join(out, 'core'), { recursive: true });
mkdirSync(join(out, 'lang'), { recursive: true });

const tessDir = dirname(require.resolve('tesseract.js/package.json'));
cpSync(join(tessDir, 'dist', 'worker.min.js'), join(out, 'worker.min.js'));

const coreDir = dirname(require.resolve('tesseract.js-core/package.json'));
for (const f of readdirSync(coreDir)) {
  if (/^tesseract-core.*\.(js|wasm)$/.test(f)) cpSync(join(coreDir, f), join(out, 'core', f));
}

for (const lang of ['eng', 'chi_sim']) {
  const pkg = dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`));
  const src = join(pkg, '4.0.0_best_int', `${lang}.traineddata.gz`);
  const alt = join(pkg, '4.0.0', `${lang}.traineddata.gz`);
  const file = existsSync(src) ? src : alt;
  if (!existsSync(file)) throw new Error(`language data not found for ${lang} in ${pkg}`);
  cpSync(file, join(out, 'lang', `${lang}.traineddata.gz`));
}
console.log('OCR assets copied to', out);
