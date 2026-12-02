import { cpSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const output = '.preview/dist';
mkdirSync(output, { recursive: true });
for (const name of ['board.js', 'investigation.js', 'projection.js', 'qrcode.mjs', 'role-thumbnails.js', 'screen.css']) {
  copyFileSync(`dist/${name}`, `${output}/${name}`);
}
copyFileSync('scripts/preview.mjs', `${output}/preview.mjs`);
copyFileSync('scripts/preview.css', `${output}/preview.css`);
cpSync('dist/visual', `${output}/visual`, { recursive: true });
const shell = readFileSync('dist/index.html', 'utf8')
  .replace(/src="\.\/screen\.js[^"]*"/, 'src="./preview.mjs"')
  .replace('</head>', '  <link rel="stylesheet" href="./preview.css">\n</head>')
  .replace('<div class="controls">', '<div class="controls"><button id="preview-toggle" type="button">Preview</button>')
  .replace('  </main>', '    <aside id="preview-panel" hidden></aside>\n  </main>');
writeFileSync(`${output}/index.html`, shell);
