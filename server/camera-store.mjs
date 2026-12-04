import { mkdir, readFile, writeFile, open, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

const directory = resolve(process.env.VRD_DATA_DIR || '.vrd-data');
const text = (value, limit = 200) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;

function validateCamera(data) {
    const deviceType = data?.deviceType || 'camera';
    if (!['camera', 'videoEndpoint', 'microphone', 'speaker', 'display'].includes(deviceType)) throw new Error('Invalid device type.');
    const hasCamera = deviceType === 'camera' || (deviceType === 'videoEndpoint' && data.hasCamera === true);
    if (!data || !text(data.brand) || !text(data.model) || (hasCamera && !text(data.mode)) || !text(data.source, 2000)) throw new Error('Brand, model, fixed picture mode and specification source are required.');
    let source;
    try { source = new URL(data.source); } catch { throw new Error('Provide an HTTP or HTTPS specification source.'); }
    if (!['http:', 'https:'].includes(source.protocol)) throw new Error('Provide an HTTP or HTTPS specification source.');
    for (const field of ['width', 'depth', 'height']) if (typeof data[field] !== 'number' || !Number.isFinite(data[field]) || data[field] <= 0 || data[field] > 10000) throw new Error('Dimensions must be positive millimeters, up to 10000.');
    if (hasCamera && (typeof data.horizontalFov !== 'number' || !Number.isFinite(data.horizontalFov) || data.horizontalFov <= 0 || data.horizontalFov >= 180)) throw new Error('Provide a verified horizontal FOV between 0 and 180 degrees.');
    const images = {};
    for (const role of ['top', 'thumbnail']) {
        const image = data.images?.[role];
        if (!image || !['image/png', 'image/jpeg'].includes(image.type) || typeof image.base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(image.base64)) throw new Error('Both images must be PNG or JPEG.');
        const bytes = Buffer.from(image.base64, 'base64');
        const png = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
        const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
        if (!bytes.length || bytes.length > 2 * 1024 * 1024 || !(image.type === 'image/png' ? png : jpeg)) throw new Error('Each image must be a PNG or JPEG file, up to 2 MB.');
        images[role] = { type: image.type, base64: bytes.toString('base64') };
    }
    const framing = {};
    for (const field of hasCamera ? ['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance'] : []) {
        if (data[field] === undefined || data[field] === null || data[field] === '') continue;
        const limit = field === 'teleHorizontalFov' ? 180 : 1000;
        if (typeof data[field] !== 'number' || !Number.isFinite(data[field]) || data[field] <= 0 || data[field] >= limit) throw new Error('Framing parameters must be positive numbers. Telephoto FOV must be below 180 degrees; distances must be below 1000 meters.');
        framing[field] = data[field];
    }
    const displayFields = {};
    if (deviceType === 'display' && data.diagonalInches !== undefined && data.diagonalInches !== '') {
        if (typeof data.diagonalInches !== 'number' || !Number.isFinite(data.diagonalInches) || data.diagonalInches <= 0 || data.diagonalInches > 1000) throw new Error('Display diagonal must be positive inches, up to 1000.');
        displayFields.diagonalInches = data.diagonalInches;
    }
    return { deviceType, hasCamera, brand: data.brand.trim(), model: data.model.trim(), mode: hasCamera ? data.mode.trim() : '', source: source.href, width: data.width, depth: data.depth, height: data.height, ...displayFields, ...(hasCamera ? { horizontalFov: data.horizontalFov, ...framing } : {}), images };
}

export async function createCamera(data) {
    const camera = { ...validateCamera(data), id: 'vrd_' + randomUUID(), revision: 1, status: 'draft', createdAt: new Date().toISOString() };
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, camera.id + '.json'), JSON.stringify(camera), { flag: 'wx' });
    return summary(camera);
}

export async function updateCamera(id, data, status) {
    if (typeof id !== 'string' || !/^vrd_[a-f0-9-]{36}$/.test(id)) throw new Error('Camera not found.');
    const fields = validateCamera(data);
    await mkdir(directory, { recursive: true });
    const lockPath = resolve(directory, id + '.lock');
    let lock;
    try { lock = await open(lockPath, 'wx'); }
    catch (error) { if (error.code === 'EEXIST') throw new Error('Camera is being updated. Try again.'); throw error; }
    try {
        const previous = await getCamera(id);
        if (!previous) throw new Error('Camera not found.');
        if ((previous.deviceType || 'camera') !== fields.deviceType) throw new Error('Device type cannot change after creation. Create a new device instead.');
        if (data.expectedRevision !== (previous.revision || 1)) throw new Error('Camera changed. Reload the draft before saving.');
        const camera = { ...fields, id, revision: (previous.revision || 1) + 1, status: status || previous.status || 'draft', createdAt: previous.createdAt, updatedAt: new Date().toISOString() };
        const temporary = resolve(directory, id + '-' + randomUUID() + '.tmp');
        await writeFile(temporary, JSON.stringify(camera), { flag: 'wx' });
        await rename(temporary, resolve(directory, id + '.json'));
        return summary(camera);
    } finally { await lock.close(); await unlink(lockPath); }
}

export async function setCameraArchived(id, expectedRevision, archived) {
    const camera = await getCamera(id);
    if (!camera) throw new Error('Camera not found.');
    return updateCamera(id, { ...camera, expectedRevision }, archived ? 'archived' : 'draft');
}

function summary({ images, ...camera }) { return { ...camera, imageRoles: Object.keys(images) }; }

export async function getCamera(id) {
    if (!/^vrd_[a-f0-9-]{36}$/.test(id)) return null;
    try { return JSON.parse(await readFile(resolve(directory, id + '.json'), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

export async function listCameras() {
    const { readdir } = await import('node:fs/promises');
    let files;
    try { files = await readdir(directory); } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
    const cameras = [];
    for (const file of files.filter(name => /^vrd_[a-f0-9-]+\.json$/.test(name))) cameras.push(summary(JSON.parse(await readFile(resolve(directory, file), 'utf8'))));
    return cameras.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
