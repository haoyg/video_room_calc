import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');
await mkdir(output, { recursive: true });
const files = ['RoomCalculator.html', 'faq.html', 'releasenotes.html', 'style.css', 'manifest.json', 'sw.js', 'LICENSE', 'FAQ.md', 'RELEASE_NOTES.md'];
for (const file of files) await cp(resolve(root, file), resolve(output, file));
for (const directory of ['js', 'assets']) await cp(resolve(root, directory), resolve(output, directory), { recursive: true });
await writeFile(resolve(output, 'index.html'), await readFile(resolve(root, 'RoomCalculator.html')));
await writeFile(resolve(output, '_headers'), '/sw.js\n  Cache-Control: no-cache\n/js/version.js\n  Cache-Control: no-cache\n/*.html\n  Cache-Control: no-cache\n');
console.log('Static editor prepared in dist. Administration, private data and server source are excluded.');
