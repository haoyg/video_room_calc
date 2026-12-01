const login = document.getElementById('login');
const session = document.getElementById('session');
const status = document.getElementById('status');
let previewId;
window.addEventListener('vrd:adminlanguagechange', () => {
    if (!session.hidden) loadCameras();
    if (previewId && !session.hidden) previewCamera(previewId);
});
function show(authenticated) {
    login.hidden = authenticated;
    session.hidden = !authenticated;
    status.textContent = '';
    document.getElementById('saved-preview').hidden = true;
    previewId = undefined;
    for (const role of ['top', 'thumbnail']) document.getElementById('saved-' + role).removeAttribute('src');
    if (authenticated) loadCameras();
    else document.getElementById('cameras').replaceChildren();
}
fetch('/api/admin/session', { cache: 'no-store' })
    .then(response => response.json()).then(data => show(data.authenticated === true))
    .catch(() => { status.textContent = 'Unable to connect to the administration server.'; });
login.addEventListener('submit', async event => {
    event.preventDefault();
    const button = login.querySelector('button');
    button.disabled = true;
    try {
        const response = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: document.getElementById('password').value }) });
        const data = await response.json();
        document.getElementById('password').value = '';
        if (!response.ok) throw new Error(data.error);
        show(true);
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
});

async function loadCameras() {
    try {
        const response = await fetch('/api/admin/cameras', { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        document.getElementById('cameras').replaceChildren(...data.cameras.map(camera => {
            const item = document.createElement('li');
            item.textContent = window.VRDAdminText(`${camera.brand} ${camera.model}, ${camera.horizontalFov}° horizontal, ${camera.mode}, draft`, `${camera.brand} ${camera.model}，水平视场角 ${camera.horizontalFov}°，${camera.mode}，草稿`);
            const preview = document.createElement('button');
            preview.type = 'button';
            preview.className = 'button';
            preview.textContent = window.VRDAdminText('Preview saved draft', '预览已保存草稿');
            preview.addEventListener('click', () => previewCamera(camera.id));
            item.append(preview);
            return item;
        }));
    } catch (error) { status.textContent = error.message; }
}

async function previewCamera(id) {
    const panel = document.getElementById('saved-preview');
    panel.hidden = true;
    try {
        const response = await fetch('/api/admin/cameras/' + encodeURIComponent(id), { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        const camera = data.camera;
        if (session.hidden) return;
        previewId = id;
        document.getElementById('saved-title').textContent = camera.brand + ' ' + camera.model;
        document.getElementById('saved-specifications').textContent = window.VRDAdminText(`${camera.width} × ${camera.depth} × ${camera.height} mm (width × depth × height). ${camera.horizontalFov}° horizontal. Mode: ${camera.mode}. Draft.`, `${camera.width} × ${camera.depth} × ${camera.height} 毫米（宽 × 深 × 高）。水平视场角 ${camera.horizontalFov}°。模式：${camera.mode}。草稿。`);
        document.getElementById('saved-source').textContent = window.VRDAdminText('Specification source: ', '规格来源：') + camera.source;
        for (const role of ['top', 'thumbnail']) {
            const image = camera.images[role];
            document.getElementById('saved-' + role).src = `data:${image.type};base64,${image.base64}`;
        }
        panel.hidden = false;
        panel.scrollIntoView({ block: 'start', behavior: 'auto' });
    } catch (error) { status.textContent = error.message; }
}

const cameraForm = document.getElementById('camera');
const imageUrls = new Map();
for (const role of ['top', 'thumbnail']) {
    cameraForm.elements[role].addEventListener('change', () => {
        if (imageUrls.has(role)) URL.revokeObjectURL(imageUrls.get(role));
        const image = document.getElementById('preview-' + role);
        const file = cameraForm.elements[role].files[0];
        image.hidden = true;
        image.removeAttribute('src');
        if (!file) return;
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
            cameraForm.elements[role].value = '';
            status.textContent = 'Choose a PNG or JPEG image up to 2 MB.';
            return;
        }
        const url = URL.createObjectURL(file);
        imageUrls.set(role, url);
        image.src = url;
        image.hidden = false;
    });
}

function encodeImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ type: file.type, base64: reader.result.split(',')[1] });
        reader.onerror = () => reject(new Error('Unable to read image.'));
        reader.readAsDataURL(file);
    });
}

cameraForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = cameraForm.querySelector('button');
    button.disabled = true;
    status.textContent = 'Saving draft…';
    try {
        const data = Object.fromEntries(new FormData(cameraForm));
        for (const field of ['width', 'depth', 'height', 'horizontalFov']) data[field] = Number(data[field]);
        data.images = {};
        for (const role of ['top', 'thumbnail']) { data.images[role] = await encodeImage(data[role]); delete data[role]; }
        const response = await fetch('/api/admin/cameras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const result = await response.json();
        if (response.status === 401) show(false);
        if (!response.ok) throw new Error(result.error);
        cameraForm.reset();
        for (const role of ['top', 'thumbnail']) {
            URL.revokeObjectURL(imageUrls.get(role));
            document.getElementById('preview-' + role).hidden = true;
        }
        await loadCameras();
        status.textContent = 'Camera draft saved. It has not been published.';
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
});
document.getElementById('logout').addEventListener('click', async () => {
    try {
        const response = await fetch('/api/admin/logout', { method: 'POST' });
        if (!response.ok) throw new Error('Unable to sign out.');
        show(false);
    } catch (error) { status.textContent = error.message; }
});
