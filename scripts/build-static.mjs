import { cp, mkdtemp, readFile, writeFile, rm, rename, lstat } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = resolve(root, 'dist');
if (dirname(destination) !== resolve(root) || basename(destination) !== 'dist') throw new Error('Invalid release output directory.');
try { if ((await lstat(destination)).isSymbolicLink()) throw new Error('Release output must not be a symbolic link.'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const output = await mkdtemp(resolve(root, '.dist-build-'));
const files = ['RoomCalculator.html', 'start.html', 'faq.html', 'releasenotes.html', 'style.css', 'manifest.json', 'sw.js', 'LICENSE', 'FAQ.md', 'RELEASE_NOTES.md'];
for (const file of files) await cp(resolve(root, file), resolve(output, file));
for (const directory of ['js', 'assets']) await cp(resolve(root, directory), resolve(output, directory), { recursive: true });
await writeFile(resolve(output, 'index.html'), await readFile(resolve(root, 'RoomCalculator.html')));
if (process.argv.includes('--with-published-resources')) {
    const { publishedCatalog } = await import('../server/published-catalog.mjs');
    const { getRelease } = await import('../server/resource-releases.mjs');
    const { createHash } = await import('node:crypto');
    const catalog = await publishedCatalog();
    const snapshots = new Map();
    const { mkdir } = await import('node:fs/promises');
    await mkdir(resolve(output, 'assets/published'), { recursive: true });
    for (const device of catalog.devices) {
        for (const field of ['topImage', 'frontImage']) {
            const match = /releases\/(release_[a-f0-9-]{36})\/images\/(vrd_[a-f0-9-]{36})\/(top|thumbnail)$/.exec(device[field]);
            if (!match) throw new Error('Invalid published image reference.');
            if (!snapshots.has(match[1])) snapshots.set(match[1], await getRelease(match[1]));
            const image = snapshots.get(match[1]).cameras.find(item => item.id === match[2]).images[match[3]];
            const bytes = Buffer.from(image.base64, 'base64');
            const filename = createHash('sha256').update(bytes).digest('hex') + (image.type === 'image/png' ? '.png' : '.jpg');
            await writeFile(resolve(output, 'assets/published', filename), bytes);
            device[field] = '../published/' + filename;
        }
    }
    await writeFile(resolve(output, 'js/published-catalog-data.js'), 'window.VRCPublishedCatalog=' + JSON.stringify(catalog).replace(/</g, '\\u003c') + ';');
}
await writeFile(resolve(output, '_headers'), '/sw.js\n  Cache-Control: no-cache\n/js/version.js\n  Cache-Control: no-cache\n/*.html\n  Cache-Control: no-cache\n');
await rm(destination, { recursive: true, force: true });
await rename(output, destination);
console.log('Static editor prepared in dist. Administration, private data and server source are excluded.');
