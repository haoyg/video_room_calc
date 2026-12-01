import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const directory = resolve(process.env.VRD_DATA_DIR || '.vrd-data', 'activity');
export async function recordActivity(action, resourceId, revision) {
    await mkdir(directory, { recursive: true });
    const event = { id: randomUUID(), time: new Date().toISOString(), actor: 'administrator', action, resourceId, ...(revision ? { revision } : {}) };
    await writeFile(resolve(directory, event.id + '.json'), JSON.stringify(event), { flag: 'wx' });
}
export async function listActivity() {
    let files;
    try { files = await readdir(directory); } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
    const events = await Promise.all(files.filter(file => /^[a-f0-9-]{36}\.json$/.test(file)).map(async file => JSON.parse(await readFile(resolve(directory, file), 'utf8'))));
    return events.sort((a, b) => b.time.localeCompare(a.time));
}
