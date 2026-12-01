import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';

test('private camera drafts persist and validate uploads', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'vrd-cameras-'));
    const localTest = process.env.VRD_TEST_LOCAL_ADMIN === '1';
    const password = localTest ? 'admin' : randomBytes(24).toString('hex');
    const origin = 'http://127.0.0.1:8791';
    let server;
    async function start() {
        server = spawn(process.execPath, ['server/server.mjs'], { env: { ...process.env, VRD_LOCAL_ADMIN: localTest ? '1' : '0', VRD_ADMIN_PASSWORD: password, VRD_DATA_DIR: directory, PORT: '8791', VRD_ORIGIN: origin }, stdio: ['ignore', 'pipe', 'pipe'] });
        await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw new Error('Server exited before starting.'); })]);
    }
    async function stop() { const exited = once(server, 'exit'); server.kill(); await exited; }
    let cookie;
    async function request(path, data, authenticated = true, requestOrigin = origin) {
        return fetch(origin + path, { method: data ? 'POST' : 'GET', headers: { Origin: requestOrigin, 'Content-Type': 'application/json', ...(authenticated && cookie ? { Cookie: cookie } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
    }
    async function login() {
        const response = await request('/api/admin/login', { password });
        assert.equal(response.status, 200);
        cookie = response.headers.get('set-cookie').split(';')[0];
    }
    try {
        await start();
        assert.equal((await request('/api/admin/cameras', null, false)).status, 401);
        await login();
        const image = { type: 'image/png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=' };
        const camera = { brand: 'Test', model: 'Fixed camera', mode: 'Fixed 16:9', source: 'https://example.com/spec', width: 100, depth: 80, height: 60, horizontalFov: 90, images: { top: image, thumbnail: image } };
        assert.equal((await request('/api/admin/cameras', camera, false)).status, 401);
        assert.equal((await request('/api/admin/cameras', camera, true, 'https://other.example')).status, 403);
        assert.equal((await request('/api/admin/cameras', { ...camera, horizontalFov: 180 })).status, 400);
        assert.equal((await request('/api/admin/cameras', { ...camera, width: -1 })).status, 400);
        assert.equal((await request('/api/admin/cameras', { ...camera, source: 'javascript:alert(1)' })).status, 400);
        assert.equal((await request('/api/admin/cameras', { ...camera, images: { top: image } })).status, 400);
        assert.equal((await request('/api/admin/cameras', { ...camera, images: { top: { type: 'image/png', base64: 'aGVsbG8=' }, thumbnail: image } })).status, 400);
        assert.equal((await request('/api/admin/cameras', camera)).status, 201);
        const saved = await (await request('/api/admin/cameras')).json();
        assert.equal(saved.cameras.length, 1);
        assert.equal(saved.cameras[0].status, 'draft');
        assert.deepEqual(saved.cameras[0].imageRoles, ['top', 'thumbnail']);
        assert.equal(saved.cameras[0].images, undefined);
        const detailPath = '/api/admin/cameras/' + saved.cameras[0].id;
        assert.equal((await request(detailPath, null, false)).status, 401);
        const detail = await (await request(detailPath)).json();
        assert.deepEqual(detail.camera.images, camera.images);
        assert.equal((await request('/api/admin/cameras/vrd_invalid')).status, 404);
        assert.equal((await request('/api/admin/releases', null, false)).status, 401);
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: null, cameraIds: [saved.cameras[0].id] }, false)).status, 401);
        const first = await (await request('/api/admin/releases/publish', { expectedToken: null, cameraIds: [saved.cameras[0].id] })).json();
        assert.ok(first.current.token);
        assert.equal(first.release.cameraCount, 1);
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: null, cameraIds: [saved.cameras[0].id] })).status, 409);
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: first.current.token, cameraIds: [] })).status, 409);
        const added = await (await request('/api/admin/cameras', { ...camera, model: 'Second camera' })).json();
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: first.current.token, cameraIds: [saved.cameras[0].id], cameraRevisions: { [saved.cameras[0].id]: 0 } })).status, 409);
        const second = await (await request('/api/admin/releases/publish', { expectedToken: first.current.token, cameraIds: [saved.cameras[0].id, added.camera.id] })).json();
        assert.equal(second.release.cameraCount, 2);
        assert.notEqual(first.current.releaseId, second.current.releaseId);
        const rollback = await (await request('/api/admin/releases/rollback', { expectedToken: second.current.token, targetId: first.current.releaseId })).json();
        assert.equal(rollback.current.releaseId, first.current.releaseId);
        assert.equal(rollback.release.cameraCount, 1);
        const releasePath = '/api/admin/releases/' + first.current.releaseId;
        assert.equal((await request(releasePath, null, false)).status, 401);
        const snapshot = await (await request(releasePath)).json();
        assert.equal(snapshot.release.cameras.length, 1);
        assert.equal(snapshot.release.cameras[0].images, undefined);
        const snapshotCameraPath = releasePath + '/cameras/' + saved.cameras[0].id;
        assert.equal((await request(snapshotCameraPath, null, false)).status, 401);
        assert.deepEqual((await (await request(snapshotCameraPath)).json()).camera.images, camera.images);
        assert.equal((await request(releasePath + '/cameras/' + added.camera.id)).status, 404);
        assert.equal((await request('/api/admin/releases/release_invalid')).status, 404);
        const updatePath = detailPath + '/update';
        const update = { ...camera, horizontalFov: 74, expectedRevision: 1 };
        assert.equal((await request(updatePath, update, false)).status, 401);
        assert.equal((await request(updatePath, update, true, 'https://other.example')).status, 403);
        assert.equal((await request(updatePath, { ...update, horizontalFov: 180 })).status, 409);
        const updated = await (await request(updatePath, update)).json();
        assert.equal(updated.camera.id, saved.cameras[0].id);
        assert.equal(updated.camera.revision, 2);
        assert.equal((await request(updatePath, update)).status, 409);
        assert.deepEqual((await (await request(detailPath)).json()).camera.images, camera.images);
        assert.equal((await (await request(snapshotCameraPath)).json()).camera.horizontalFov, 90);
        assert.equal((await (await request(detailPath)).json()).camera.horizontalFov, 74);
        const releaseList = await (await request('/api/admin/releases')).json();
        assert.equal(releaseList.releases.length, 2);
        assert.equal(releaseList.current.releaseId, first.current.releaseId);
        const [file] = await readdir(directory);
        assert.equal((await request('/.vrd-data/' + file)).status, 404);
        await stop();
        await start();
        await login();
        assert.equal((await (await request('/api/admin/cameras')).json()).cameras.length, 2);
        assert.equal((await (await request(detailPath)).json()).camera.revision, 2);
        const afterRestart = await (await request('/api/admin/releases')).json();
        assert.equal(afterRestart.current.releaseId, first.current.releaseId);
        assert.equal(afterRestart.releases.length, 2);
    } finally {
        if (server && server.exitCode === null) await stop();
        await rm(directory, { recursive: true, force: true });
    }
});
