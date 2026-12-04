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
        assert.equal((await request('/api/admin/editor-preview?camera=vrd_invalid', null, false)).status, 401);
        assert.equal((await request('/api/admin/editor-preview?camera=vrd_invalid')).status, 404);
        const image = { type: 'image/png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=' };
        const camera = { brand: 'Test', model: 'Fixed camera', mode: 'Fixed 16:9', source: 'https://example.com/spec', width: 100, depth: 80, height: 60, horizontalFov: 90, teleHorizontalFov: 60, onePersonDistance: 3, twoPersonDistance: 5, images: { top: image, thumbnail: image } };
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
        const previewHtml = await (await request('/api/admin/editor-preview?camera=' + saved.cameras[0].id)).text();
        assert.ok(previewHtml.includes('/admin/preview-isolation.js'));
        assert.ok(previewHtml.includes('/admin/editor-preview.js'));
        assert.ok(previewHtml.includes('if (false)'));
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
        async function catalogue() {
            const response = await request('/js/published-catalog-data.js', null, false);
            assert.equal(response.status, 200);
            return JSON.parse((await response.text()).replace(/^window\.VRCPublishedCatalog=/, '').replace(/;$/, ''));
        }
        const initialCatalogue = await catalogue();
        const initialDevice = initialCatalogue.devices[0];
        assert.equal(initialCatalogue.activeIds.length, 1);
        assert.equal(initialDevice.onePersonDistance, 3);
        assert.equal(initialDevice.teleHorizontalFOV, 60);
        assert.equal(initialDevice.brand, camera.brand);
        assert.equal(initialDevice.model, camera.model);
        assert.equal(initialDevice.specificationSource, camera.source);
        const imageUrl = new URL('/assets/images/' + initialDevice.topImage, origin);
        const releasedImage = await request(imageUrl.pathname, null, false);
        assert.equal(releasedImage.status, 200);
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
        const rolledCatalogue = await catalogue();
        assert.equal(rolledCatalogue.activeIds.length, 1);
        assert.equal(rolledCatalogue.devices.find(device => device.id === initialDevice.id).key, initialDevice.key);
        assert.equal(rolledCatalogue.devices.length, 2);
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
        const update = { ...camera, horizontalFov: 74, source: 'https://example.com/revised-spec', expectedRevision: 1 };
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
        const draftCatalogue = await catalogue();
        assert.equal(draftCatalogue.devices.find(device => device.id === initialDevice.id).wideHorizontalFOV, 90);
        assert.ok(!draftCatalogue.devices.some(device => device.wideHorizontalFOV === 74));
        const revisedResponse = await request('/api/admin/releases/publish', {
            expectedToken: rollback.current.token,
            cameraIds: [updated.camera.id],
            cameraRevisions: { [updated.camera.id]: 2 }
        });
        assert.equal(revisedResponse.status, 200);
        const revised = await revisedResponse.json();
        const revisedCatalogue = await catalogue();
        assert.equal(revisedCatalogue.activeIds.length, 1);
        const active = revisedCatalogue.devices.find(device => device.id === revisedCatalogue.activeIds[0]);
        assert.equal(active.wideHorizontalFOV, 74);
        assert.equal(active.specificationSource, update.source);
        assert.notEqual(active.key, initialDevice.key);
        assert.deepEqual(revisedCatalogue.devices.find(device => device.key === initialDevice.key), initialDevice);
        const restoredRelease = await request('/api/admin/releases/rollback', {
            expectedToken: revised.current.token,
            targetId: first.current.releaseId
        });
        assert.equal(restoredRelease.status, 200);
        const restoredPointer = (await restoredRelease.json()).current;
        const restoredCatalogue = await catalogue();
        assert.deepEqual(restoredCatalogue.activeIds, [initialDevice.id]);
        assert.deepEqual(restoredCatalogue.devices.find(device => device.key === active.key), active);
        for (const device of [initialDevice, active]) {
            const path = new URL('/assets/images/' + device.topImage, origin).pathname;
            assert.equal((await request(path, null, false)).status, 200);
        }
        for (const path of ['/api/admin/assets', '/api/admin/activity', '/api/admin/settings']) assert.equal((await request(path, null, false)).status, 401);
        const assets = await (await request('/api/admin/assets')).json();
        assert.equal(assets.assets.length, 4);
        assert.ok(assets.assets.every(asset => asset.hash.length === 64 && asset.size > 0 && !asset.base64));
        const imagePath = '/api/admin/images/' + saved.cameras[0].id + '/top';
        assert.equal((await request(imagePath, null, false)).status, 401);
        const imageResponse = await request(imagePath);
        assert.equal(imageResponse.headers.get('content-type'), 'image/png');
        assert.equal(Buffer.from(await imageResponse.arrayBuffer()).toString('base64'), camera.images.top.base64);
        const archive = await (await request(detailPath + '/archive', { expectedRevision: 2 })).json();
        assert.equal(archive.camera.status, 'archived');
        assert.equal(archive.camera.revision, 3);
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: restoredPointer.token, cameraIds: [saved.cameras[0].id] })).status, 409);
        assert.equal((await (await request(snapshotCameraPath)).json()).camera.status, 'draft');
        assert.equal((await request(detailPath + '/restore', { expectedRevision: 2 })).status, 409);
        const restored = await (await request(detailPath + '/restore', { expectedRevision: 3 })).json();
        assert.equal(restored.camera.status, 'draft');
        assert.equal(restored.camera.revision, 4);
        const activity = await (await request('/api/admin/activity')).json();
        for (const action of ['camera.create', 'camera.update', 'camera.archive', 'camera.restore', 'release.publish', 'release.rollback']) assert.ok(activity.events.some(event => event.action === action));
        assert.ok(activity.events.every(event => !Object.hasOwn(event, 'password')));
        const settings = await (await request('/api/admin/settings')).json();
        assert.equal(settings.publicCatalogueConnected, false);
        assert.equal(settings.storage, 'local-files');
        const releaseList = await (await request('/api/admin/releases')).json();
        assert.equal(releaseList.releases.length, 3);
        assert.equal(releaseList.current.releaseId, first.current.releaseId);
        const incomplete = { ...camera, model: 'Incomplete draft' };
        delete incomplete.teleHorizontalFov;
        delete incomplete.onePersonDistance;
        delete incomplete.twoPersonDistance;
        const incompleteResponse = await request('/api/admin/cameras', incomplete);
        assert.equal(incompleteResponse.status, 201);
        const incompleteDraft = (await incompleteResponse.json()).camera;
        assert.equal((await request('/api/admin/editor-preview?camera=' + incompleteDraft.id)).status, 409);
        assert.equal(incompleteDraft.teleHorizontalFov, undefined);
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: releaseList.current.token, cameraIds: [incompleteDraft.id] })).status, 409);
        assert.equal((await request('/api/admin/cameras', { ...camera, teleHorizontalFov: 180 })).status, 400);
        const [file] = await readdir(directory);
        assert.equal((await request('/.vrd-data/' + file)).status, 404);
        await stop();
        await start();
        await login();
        assert.equal((await (await request('/api/admin/cameras')).json()).cameras.length, 3);
        assert.equal((await (await request(detailPath)).json()).camera.revision, 4);
        const afterRestart = await (await request('/api/admin/releases')).json();
        assert.equal(afterRestart.current.releaseId, first.current.releaseId);
        assert.equal(afterRestart.releases.length, 3);
        assert.deepEqual((await catalogue()).devices.find(device => device.key === active.key), active);
        const genericDevices = [];
        for (const deviceType of ['videoEndpoint', 'microphone', 'speaker', 'display']) {
            const generic = { ...camera, deviceType, model: 'Test ' + deviceType };
            for (const field of ['mode', 'horizontalFov', 'teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance']) delete generic[field];
            const response = await request('/api/admin/devices', generic);
            assert.equal(response.status, 201);
            const device = (await response.json()).camera;
            assert.equal(device.deviceType, deviceType);
            assert.equal(device.hasCamera, false);
            assert.equal(device.horizontalFov, undefined);
            assert.equal((await request('/api/admin/editor-preview?camera=' + device.id)).status, 409);
            genericDevices.push(device.id);
        }
        const genericRelease = await request('/api/admin/releases/publish', { expectedToken: afterRestart.current.token, cameraIds: genericDevices });
        assert.equal(genericRelease.status, 200);
        assert.equal((await genericRelease.json()).release.cameraCount, 4);
        assert.equal((await catalogue()).activeIds.length, 3);
        assert.equal((await request('/api/admin/devices', { ...camera, deviceType: 'display', diagonalInches: -1 })).status, 400);
        const displayResponse = await request('/api/admin/devices', { ...camera, deviceType: 'display', diagonalInches: 55 });
        assert.equal(displayResponse.status, 201);
        const display = (await displayResponse.json()).camera;
        assert.equal(display.diagonalInches, 55);
        const displayState = await (await request('/api/admin/releases')).json();
        assert.equal((await request('/api/admin/releases/publish', { expectedToken: displayState.current.token, cameraIds: [display.id] })).status, 200);
        const displayCatalogue = await catalogue();
        assert.equal(displayCatalogue.activeIds.length, 1);
        assert.equal(displayCatalogue.devices.find(device => device.id === displayCatalogue.activeIds[0]).diagonalInches, 55);
        assert.ok(displayCatalogue.devices.every(device => !device.id.includes('-')));
        assert.equal((await request('/api/admin/devices', { ...camera, deviceType: 'unknown' })).status, 400);
        const endpointResponse = await request('/api/admin/devices', { ...camera, deviceType: 'videoEndpoint', hasCamera: true });
        assert.equal(endpointResponse.status, 201);
        const endpoint = (await endpointResponse.json()).camera;
        assert.equal(endpoint.hasCamera, true);
        assert.equal((await request('/api/admin/editor-preview?camera=' + endpoint.id)).status, 200);
        assert.equal((await request(detailPath + '/update', { ...camera, deviceType: 'display', expectedRevision: 4 })).status, 409);
    } finally {
        if (server && server.exitCode === null) await stop();
        await rm(directory, { recursive: true, force: true });
    }
});
