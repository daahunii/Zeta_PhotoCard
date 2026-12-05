// Content scripts run as classic scripts: they cannot use `import`.
// Fails the build if dist/content.js depends on a shared chunk.
import fs from 'node:fs';

const code = fs.readFileSync('dist/content.js', 'utf8');
if (/(^|[;\s])import\s*[{*\w]|\bimport\s*\(/.test(code)) {
  console.error(
    'dist/content.js contains an import statement; content scripts must be self-contained.',
  );
  process.exit(1);
}
for (const file of ['manifest.json', 'background.js', 'sidepanel.html', 'content.js']) {
  if (!fs.existsSync(`dist/${file}`)) {
    console.error(`dist/${file} is missing`);
    process.exit(1);
  }
}
console.log('dist check: content script is self-contained');
