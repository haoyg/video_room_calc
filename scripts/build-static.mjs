import { cp, mkdtemp, readFile, writeFile, rm, rename, lstat } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = resolve(root, 'dist');
if (dirname(destination) !== resolve(root) || basename(destination) !== 'dist') throw new Error('Invalid release output directory.');
try { if ((await lstat(destination)).isSymbolicLink()) throw new Error('Release output must not be a symbolic link.'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const output = await mkdtemp(resolve(root, '.dist-build-'));
const files = ['RoomCalculator.html', 'faq.html', 'releasenotes.html', 'style.css', 'manifest.json', 'sw.js', 'LICENSE', 'FAQ.md', 'RELEASE_NOTES.md'];
for (const file of files) await cp(resolve(root, file), resolve(output, file));
for (const directory of ['js', 'assets']) await cp(resolve(root, directory), resolve(output, directory), { recursive: true });
await writeFile(resolve(output, 'index.html'), await readFile(resolve(root, 'RoomCalculator.html')));
await writeFile(resolve(output, '_headers'), '/sw.js\n  Cache-Control: no-cache\n/js/version.js\n  Cache-Control: no-cache\n/*.html\n  Cache-Control: no-cache\n');
await rm(destination, { recursive: true, force: true });
await rename(output, destination);
console.log('Static editor prepared in dist. Administration, private data and server source are excluded.');
