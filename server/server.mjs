import http from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCamera, listCameras, getCamera, updateCamera, setCameraArchived } from './camera-store.mjs';
import { listReleases, changeRelease, getRelease, committedReleaseIds } from './resource-releases.mjs';
import { recordActivity, listActivity } from './activity-store.mjs';
import { publishedCatalog } from './published-catalog.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const password = process.env.VRD_ADMIN_PASSWORD;
const origin = process.env.VRD_ORIGIN || 'http://127.0.0.1:8787';
const localDevelopment = process.env.VRD_LOCAL_ADMIN === '1' && new URL(origin).protocol === 'http:' && new URL(origin).hostname === '127.0.0.1';
if (!password || (!localDevelopment && password.length < 16)) throw new Error('Set VRD_ADMIN_PASSWORD to at least 16 characters. Short passwords require explicit loopback development mode.');
const salt = randomBytes(32);
const expected = scryptSync(password, salt, 64);
const sessions = new Map();
const attempts = new Map();
const secure = new URL(origin).protocol === 'https:';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

function json(res, status, value) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value));
}

http.createServer(async (req, res) => {
    try {
        const url = new URL(req.url, origin);
        if (req.method === 'GET' && url.pathname === '/js/published-catalog-data.js') {
            const catalog = await publishedCatalog();
            res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
            return res.end('window.VRCPublishedCatalog=' + JSON.stringify(catalog).replace(/</g, '\\u003c') + ';');
        }
        if (req.method === 'GET' && url.pathname.startsWith('/api/catalog/releases/')) {
            const match = /^\/api\/catalog\/releases\/(release_[a-f0-9-]{36})\/images\/(vrd_[a-f0-9-]{36})\/(top|thumbnail)$/.exec(url.pathname);
            const release = match && (await committedReleaseIds()).includes(match[1]) ? await getRelease(match[1]) : null;
            const image = release?.cameras.find(device => device.id === match[2])?.images[match[3]];
            if (!image) return json(res, 404, { error: 'Not found.' });
            res.writeHead(200, { 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
            return res.end(Buffer.from(image.base64, 'base64'));
        }
        url.pathname = url.pathname.replace(/^\/api\/admin\/devices(?=\/|$)/, '/api/admin/cameras');
        if (url.pathname === '/api/admin/editor-preview' && req.method === 'GET') {
            const token = /(?:^|;\s*)vrd_session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
            if (!(sessions.get(token) > Date.now())) return json(res, 401, { error: 'Sign in required.' });
            const camera = await getCamera(url.searchParams.get('camera'));
            if (!camera) return json(res, 404, { error: 'Camera not found.' });
            if ((camera.deviceType || 'camera') !== 'camera' && !camera.hasCamera) return json(res, 409, { error: 'This device has no camera coverage preview.' });
            if (!['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance'].every(field => typeof camera[field] === 'number' && camera[field] > 0)) return json(res, 409, { error: 'Complete telephoto horizontal FOV and both framing distances before publishing.' });
            const html = (await readFile(resolve(root, 'RoomCalculator.html'), 'utf8'))
                .replace('<head>', '<head><base href="/"><script src="/admin/preview-isolation.js"></script>')
                .replace("if ('serviceWorker' in navigator)", 'if (false)')
                .replace('</body>', '<script src="/admin/editor-preview.js"></script></body>');
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
            return res.end(html);
        }
        if (url.pathname.startsWith('/api/')) {
            res.setHeader('Cache-Control', 'no-store');
            const token = /(?:^|;\s*)vrd_session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
            const valid = sessions.get(token) > Date.now();
            for (const [key, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(key);
            if (req.method === 'GET' && url.pathname === '/api/admin/session') return json(res, valid ? 200 : 401, { authenticated: valid });
            if (req.method === 'GET' && url.pathname.startsWith('/api/admin/images/')) {
                if (!valid) return json(res, 401, { error: 'Sign in required.' });
                const match = /^\/api\/admin\/images\/(vrd_[a-f0-9-]{36})\/(top|thumbnail)$/.exec(url.pathname);
                const camera = match ? await getCamera(match[1]) : null;
                const image = camera?.images[match?.[2]];
                if (!image) return json(res, 404, { error: 'Not found.' });
                res.writeHead(200, { 'Content-Type': image.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
                return res.end(Buffer.from(image.base64, 'base64'));
            }
            if (req.method === 'GET' && ['/api/admin/activity', '/api/admin/settings', '/api/admin/assets'].includes(url.pathname)) {
                if (!valid) return json(res, 401, { error: 'Sign in required.' });
                if (url.pathname.endsWith('/activity')) return json(res, 200, { events: await listActivity() });
                if (url.pathname.endsWith('/assets')) {
                    const assets = [];
                    for (const summary of await listCameras()) {
                        const camera = await getCamera(summary.id);
                        for (const [role, image] of Object.entries(camera.images)) {
                            const bytes = Buffer.from(image.base64, 'base64');
                            assets.push({ hash: createHash('sha256').update(bytes).digest('hex'), role, type: image.type, size: bytes.length, cameraId: camera.id, brand: camera.brand, model: camera.model, revision: camera.revision || 1, status: camera.status });
                        }
                    }
                    return json(res, 200, { assets });
                }
                return json(res, 200, { mode: localDevelopment ? 'local-development' : 'standard', storage: 'local-files', sessionHours: 8, imageLimitMB: 2, publicCatalogueConnected: false, sharedAdministrator: true });
            }
            if (req.method === 'GET' && url.pathname.startsWith('/api/admin/releases/')) {
                if (!valid) return json(res, 401, { error: 'Sign in required.' });
                const match = /^\/api\/admin\/releases\/(release_[a-f0-9-]{36})(?:\/cameras\/(vrd_[a-f0-9-]{36}))?$/.exec(url.pathname);
                if (!match) return json(res, 404, { error: 'Release not found.' });
                let release;
                try { release = await getRelease(match[1]); }
                catch { return json(res, 409, { error: 'Release integrity check failed.' }); }
                if (!release) return json(res, 404, { error: 'Release not found.' });
                if (match[2]) {
                    const camera = release.cameras.find(camera => camera.id === match[2]);
                    return json(res, camera ? 200 : 404, camera ? { camera, releaseId: release.id } : { error: 'Camera not found.' });
                }
                return json(res, 200, { release: { ...release, cameras: release.cameras.map(({ images, ...camera }) => ({ ...camera, imageRoles: Object.keys(images) })) } });
            }
            if (['/api/admin/releases', '/api/admin/releases/publish', '/api/admin/releases/rollback'].includes(url.pathname)) {
                if (!valid) return json(res, 401, { error: 'Sign in required.' });
                if (req.method === 'GET' && url.pathname === '/api/admin/releases') return json(res, 200, await listReleases());
                if (req.method !== 'POST' || req.headers.origin !== origin) return json(res, 403, { error: 'Request origin is not allowed.' });
                if (!['/api/admin/releases/publish', '/api/admin/releases/rollback'].includes(url.pathname)) return json(res, 405, { error: 'Method not allowed.' });
                if (!(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { error: 'JSON required.' });
                let body = '';
                for await (const chunk of req) { body += chunk; if (body.length > 16384) return json(res, 413, { error: 'Request too large.' }); }
                try {
                    const action = url.pathname.endsWith('/publish') ? 'publish' : 'rollback';
                    const result = await changeRelease(action, JSON.parse(body));
                    await recordActivity('release.' + action, result.current.releaseId);
                    return json(res, 200, result);
                }
                catch (error) { return json(res, 409, { error: error.message }); }
            }
            if (req.method === 'GET' && url.pathname.startsWith('/api/admin/cameras/')) {
                if (!valid) return json(res, 401, { error: 'Sign in required.' });
                const camera = await getCamera(url.pathname.slice('/api/admin/cameras/'.length));
                return json(res, camera ? 200 : 404, camera ? { camera } : { error: 'Camera not found.' });
            }
            const cameraUpdate = /^\/api\/admin\/cameras\/(vrd_[a-f0-9-]{36})\/(update|archive|restore)$/.exec(url.pathname);
            if (url.pathname === '/api/admin/cameras' || cameraUpdate) {
                if (!valid) return json(res, 401, { error: 'Sign in required.' });
                if (req.method === 'GET' && !cameraUpdate) return json(res, 200, { cameras: await listCameras() });
                if (req.method !== 'POST' || req.headers.origin !== origin) return json(res, 403, { error: 'Request origin is not allowed.' });
                if (!(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { error: 'JSON required.' });
                let body = '';
                for await (const chunk of req) {
                    body += chunk;
                    if (body.length > 6 * 1024 * 1024) return json(res, 413, { error: 'Upload too large.' });
                }
                let data;
                try { data = JSON.parse(body); } catch { return json(res, 400, { error: 'Invalid JSON.' }); }
                try {
                    const action = cameraUpdate?.[2] || 'create';
                    const camera = !cameraUpdate ? await createCamera(data) : action === 'update' ? await updateCamera(cameraUpdate[1], data) : await setCameraArchived(cameraUpdate[1], data.expectedRevision, action === 'archive');
                    await recordActivity('camera.' + action, camera.id, camera.revision);
                    return json(res, cameraUpdate ? 200 : 201, { camera });
                }
                catch (error) { return json(res, cameraUpdate ? 409 : 400, { error: error.message }); }
            }
            if (req.method !== 'POST' || req.headers.origin !== origin) return json(res, 403, { error: 'Request origin is not allowed.' });
            if (url.pathname === '/api/admin/logout') {
                if (valid) await recordActivity('session.logout', 'administrator');
                sessions.delete(token);
                res.setHeader('Set-Cookie', `vrd_session=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0${secure ? '; Secure' : ''}`);
                return json(res, 200, { authenticated: false });
            }
            if (url.pathname === '/api/admin/login') {
                const address = req.socket.remoteAddress;
                const now = Date.now();
                const recent = (attempts.get(address) || []).filter(time => now - time < 600000);
                attempts.set(address, recent);
                if (recent.length >= 5) return json(res, 429, { error: 'Too many attempts. Try again in 10 minutes.' });
                recent.push(now);
                if (!(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { error: 'JSON required.' });
                let body = '';
                for await (const chunk of req) {
                    body += chunk;
                    if (body.length > 4096) return json(res, 413, { error: 'Request too large.' });
                }
                let data;
                try { data = JSON.parse(body); } catch { return json(res, 400, { error: 'Invalid JSON.' }); }
                if (typeof data.password !== 'string' || !timingSafeEqual(scryptSync(data.password, salt, 64), expected)) return json(res, 401, { error: 'Invalid password.' });
                attempts.delete(address);
                if (token) sessions.delete(token);
                const session = randomBytes(32).toString('hex');
                sessions.set(session, now + 28800000);
                await recordActivity('session.login', 'administrator');
                res.setHeader('Set-Cookie', `vrd_session=${session}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=28800${secure ? '; Secure' : ''}`);
                return json(res, 200, { authenticated: true });
            }
            return json(res, valid ? 404 : 401, { error: valid ? 'Not found.' : 'Sign in required.' });
        }
        if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'Method not allowed.' });
        const pathname = decodeURIComponent(url.pathname);
        const relative = pathname === '/' ? 'RoomCalculator.html' : pathname === '/admin' || pathname === '/admin/' ? 'admin/index.html' : pathname.slice(1);
        const allowed = ['RoomCalculator.html', 'start.html', 'faq.html', 'releasenotes.html', 'style.css', 'manifest.json', 'sw.js'];
        if (!allowed.includes(relative) && !['assets/', 'js/', 'admin/'].some(prefix => relative.startsWith(prefix))) return json(res, 404, { error: 'Not found.' });
        const file = resolve(root, relative);
        if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) return json(res, 404, { error: 'Not found.' });
        if (relative.split(/[\\/]/).some(part => part === '..' || part.startsWith('.'))) return json(res, 404, { error: 'Not found.' });
        const bytes = await readFile(file);
        res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
        json(res, error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 400, { error: 'Unable to process request.' });
    }
}).listen(Number(process.env.PORT || 8787), '127.0.0.1', () => console.log(`Video Room Designer server: ${origin}/admin`));
