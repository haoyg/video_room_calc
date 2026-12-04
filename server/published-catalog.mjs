import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { listReleases, getRelease, committedReleaseIds } from './resource-releases.mjs';

const directory = resolve(process.env.VRD_DATA_DIR || '.vrd-data');
const root = fileURLToPath(new URL('../', import.meta.url));
let queue = Promise.resolve();
export function publishedCatalog() {
    const work = queue.then(buildCatalog);
    queue = work.catch(() => {});
    return work;
}
async function buildCatalog() {
    const { current, releases } = await listReleases();
    if (!current.releaseId) return { schemaVersion: 1, releaseId: null, devices: [], activeIds: [] };
    const reserved = new Set([...((await readFile(resolve(root, 'js/roomcalc.js'), 'utf8')).matchAll(/key:\s*['"]([^'"]+)['"]/g))].map(match => match[1]));
    let keys;
    try { keys = JSON.parse(await readFile(resolve(directory, 'catalog-keys.json'), 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; keys = {}; }
    const used = new Set([...reserved, ...Object.values(keys)]);
    const devices = new Map();
    const committed = new Set(await committedReleaseIds(current));
    let activeIds = [];
    for (const summary of releases.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
        if (!committed.has(summary.id)) continue;
        const release = await getRelease(summary.id);
        const releaseIds = [];
        for (const source of release.cameras) {
            const type = source.deviceType || 'camera';
            if (type === 'display' && !(source.diagonalInches > 0)) continue;
            const hasCamera = type === 'camera' || source.hasCamera === true;
            if (hasCamera && !['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance'].every(field => source[field] > 0)) continue;
            const id = source.id.replaceAll('-', '') + '_r' + (source.revision || 1);
            if (!keys[id]) {
                for (let value = 675; value >= 0; value--) {
                    const key = String.fromCharCode(65 + Math.floor(value / 26), 65 + value % 26);
                    if (!used.has(key)) { keys[id] = key; used.add(key); break; }
                }
                if (!keys[id]) throw new Error('Published device share code capacity reached.');
            }
            releaseIds.push(id);
            if (devices.has(id)) continue;
            const parentGroup = ['microphone', 'speaker'].includes(type) ? 'microphones' : type === 'display' ? 'displays' : 'videoDevices';
            const imageBase = '../../api/catalog/releases/' + release.id + '/images/' + source.id + '/';
            devices.set(id, { id, key: keys[id], name: source.brand + ' ' + source.model, brand: source.brand, model: source.model, specificationSource: source.source, deviceType: type, revision: source.revision || 1, parentGroup, cameraOnly: type === 'camera', width: source.width, depth: source.depth, height: source.height, topImage: imageBase + 'top', frontImage: imageBase + 'thumbnail', ...(type === 'display' ? { diagonalInches: source.diagonalInches } : {}), ...(hasCamera ? { wideHorizontalFOV: source.horizontalFov, teleHorizontalFOV: source.teleHorizontalFov, onePersonDistance: source.onePersonDistance, twoPersonDistance: source.twoPersonDistance } : {}) });
        }
        if (release.id === current.releaseId) activeIds = releaseIds;
    }
    await mkdir(directory, { recursive: true });
    const temporary = resolve(directory, 'catalog-keys-' + randomUUID() + '.tmp');
    await writeFile(temporary, JSON.stringify(keys));
    await rename(temporary, resolve(directory, 'catalog-keys.json'));
    return { schemaVersion: 1, releaseId: current.releaseId, devices: [...devices.values()], activeIds };
}
