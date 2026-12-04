import { mkdir, readFile, writeFile, rename, open, unlink, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { getCamera } from './camera-store.mjs';

const directory = resolve(process.env.VRD_DATA_DIR || '.vrd-data', 'releases');
const validId = id => typeof id === 'string' && /^release_[a-f0-9-]{36}$/.test(id);
async function state() {
    try { return JSON.parse(await readFile(resolve(directory, 'current.json'), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return { token: null, releaseId: null }; throw error; }
}
async function readRelease(id) {
    if (!validId(id)) throw new Error('Invalid release.');
    const release = JSON.parse(await readFile(resolve(directory, id + '.json'), 'utf8'));
    if (release.schemaVersion !== 1) throw new Error('Incompatible release format.');
    if (release.hash !== createHash('sha256').update(JSON.stringify(release.cameras)).digest('hex')) throw new Error('Release integrity check failed.');
    return release;
}
export async function getRelease(id) {
    try { return await readRelease(id); }
    catch (error) { if (error.code === 'ENOENT' || error.message === 'Invalid release.') return null; throw error; }
}
export async function committedReleaseIds(pointer = null) {
    pointer = pointer || await state();
    if (Array.isArray(pointer.releaseIds)) return pointer.releaseIds;
    const ids = new Set();
    const pending = [pointer.releaseId, pointer.previousReleaseId].filter(Boolean);
    while (pending.length) {
        const id = pending.pop();
        if (ids.has(id)) continue;
        const release = await getRelease(id);
        if (!release) continue;
        ids.add(id);
        if (release.previousReleaseId) pending.push(release.previousReleaseId);
    }
    return [...ids];
}
function summary({ cameras, ...release }) { return { ...release, cameraCount: cameras.length }; }
export async function listReleases() {
    await mkdir(directory, { recursive: true });
    const releases = [];
    for (const file of await readdir(directory)) if (/^release_[a-f0-9-]{36}\.json$/.test(file)) releases.push(summary(await readRelease(file.slice(0, -5))));
    return { current: await state(), releases: releases.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
}
export async function changeRelease(action, data) {
    if (!data || typeof data !== 'object' || !Object.hasOwn(data, 'expectedToken')) throw new Error('Current release token is required.');
    await mkdir(directory, { recursive: true });
    let lock;
    try { lock = await open(resolve(directory, 'publish.lock'), 'wx'); }
    catch (error) { if (error.code === 'EEXIST') throw new Error('Another release operation is in progress.'); throw error; }
    try {
        const previous = await state();
        if (previous.token !== data.expectedToken) throw new Error('Release changed. Refresh before trying again.');
        let release;
        if (action === 'publish') {
            if (!Array.isArray(data.cameraIds) || !data.cameraIds.length || data.cameraIds.length > 100 || new Set(data.cameraIds).size !== data.cameraIds.length) throw new Error('Select between 1 and 100 unique cameras.');
            const cameras = [];
            for (const id of data.cameraIds) {
                const camera = await getCamera(id);
                if (!camera) throw new Error('Camera not found.');
                if (camera.status === 'archived') throw new Error('Archived cameras cannot be published.');
                const hasCamera = (camera.deviceType || 'camera') === 'camera' || camera.hasCamera === true;
                if (hasCamera && !['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance'].every(field => typeof camera[field] === 'number' && Number.isFinite(camera[field]) && camera[field] > 0)) throw new Error('Complete telephoto horizontal FOV and both framing distances before publishing.');
                if (data.cameraRevisions && data.cameraRevisions[id] !== (camera.revision || 1)) throw new Error('Selected camera changed. Refresh and select it again.');
                cameras.push(camera);
            }
            release = { id: 'release_' + randomUUID(), schemaVersion: 1, createdAt: new Date().toISOString(), previousReleaseId: previous.releaseId, hash: createHash('sha256').update(JSON.stringify(cameras)).digest('hex'), cameras };
            await writeFile(resolve(directory, release.id + '.json'), JSON.stringify(release), { flag: 'wx' });
            await readRelease(release.id);
        } else {
            release = await readRelease(data.targetId);
        }
        const releaseIds = [...new Set([...(await committedReleaseIds(previous)), release.id])];
        const current = { token: randomUUID(), releaseId: release.id, releaseIds, previousReleaseId: previous.releaseId, changedAt: new Date().toISOString(), action };
        const temporary = resolve(directory, 'current-' + current.token + '.tmp');
        await writeFile(temporary, JSON.stringify(current), { flag: 'wx' });
        await rename(temporary, resolve(directory, 'current.json'));
        return { current, release: summary(release) };
    } finally { await lock.close(); await unlink(resolve(directory, 'publish.lock')); }
}
