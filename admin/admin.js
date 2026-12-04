const login = document.getElementById('login');
const session = document.getElementById('session');
const status = document.getElementById('status');
let previewId;
let previewReleaseId;
let inspectedReleaseId;
let releaseToken = null;
let listedCameraIds = [];
let cameraRevisions = new Map();
const selectedCameraIds = new Set();
let releaseBusy = false;
let editingCamera;
window.addEventListener('vrd:adminlanguagechange', () => {
    if (!session.hidden) loadCameras();
    if (!session.hidden) loadReleases();
    if (inspectedReleaseId && !session.hidden) inspectRelease(inspectedReleaseId);
    if (previewId && !session.hidden) previewCamera(previewId, previewReleaseId);
});
function show(authenticated) {
    login.hidden = authenticated;
    session.hidden = !authenticated;
    status.textContent = '';
    document.getElementById('saved-preview').hidden = true;
    previewId = undefined;
    previewReleaseId = undefined;
    inspectedReleaseId = undefined;
    document.getElementById('release-preview').hidden = true;
    document.getElementById('release-cameras').replaceChildren();
    document.getElementById('saved-context').textContent = '';
    if (!authenticated) resetCameraForm();
    for (const role of ['top', 'thumbnail']) document.getElementById('saved-' + role).removeAttribute('src');
    if (authenticated) { loadCameras(); loadReleases(); }
    else document.getElementById('cameras').replaceChildren();
    if (!authenticated) { document.getElementById('releases').replaceChildren(); document.getElementById('current-release').textContent = ''; listedCameraIds = []; releaseToken = null; selectedCameraIds.clear(); cameraRevisions.clear(); updateSelection(); }
    window.dispatchEvent(new CustomEvent('vrd:adminsession', { detail: authenticated }));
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
        const response = await fetch('/api/admin/devices', { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (session.hidden) return;
        listedCameraIds = data.cameras.map(camera => camera.id);
        const nextRevisions = new Map(data.cameras.map(camera => [camera.id, camera.revision || 1]));
        for (const id of selectedCameraIds) if (!nextRevisions.has(id) || cameraRevisions.get(id) !== nextRevisions.get(id)) selectedCameraIds.delete(id);
        cameraRevisions = nextRevisions;
        for (const camera of data.cameras) if (camera.status === 'archived') selectedCameraIds.delete(camera.id);
        window.dispatchEvent(new CustomEvent('vrd:admincameras', { detail: data.cameras }));
        document.getElementById('cameras').replaceChildren(...data.cameras.map(camera => {
            if (window.VRDAdminShell) return window.VRDAdminShell.cameraRow(camera);
            const item = document.createElement('li');
            item.textContent = window.VRDAdminText(`${camera.brand} ${camera.model}, ${camera.horizontalFov}° horizontal, ${camera.mode}, draft`, `${camera.brand} ${camera.model}，水平视场角 ${camera.horizontalFov}°，${camera.mode}，草稿`);
            const label = document.createElement('label');
            label.textContent = window.VRDAdminText('Include in resource release', '包含在本次资源版本中');
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = selectedCameraIds.has(camera.id);
            checkbox.dataset.cameraId = camera.id;
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) selectedCameraIds.add(camera.id);
                else selectedCameraIds.delete(camera.id);
                updateSelection();
            });
            label.prepend(checkbox);
            item.prepend(label);
            const preview = document.createElement('button');
            preview.type = 'button';
            preview.className = 'button';
            preview.textContent = window.VRDAdminText('Preview saved draft', '预览已保存草稿');
            preview.addEventListener('click', () => previewCamera(camera.id));
            item.append(preview);
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'button';
            edit.textContent = window.VRDAdminText('Edit draft', '编辑草稿');
            edit.addEventListener('click', () => editCamera(camera.id));
            item.append(edit);
            return item;
        }));
        updateSelection();
    } catch (error) { status.textContent = error.message; }
}

async function loadReleases() {
    try {
        const response = await fetch('/api/admin/releases', { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (session.hidden) return;
        releaseToken = data.current.token;
        window.dispatchEvent(new CustomEvent('vrd:adminreleases', { detail: data }));
        document.getElementById('current-release').textContent = window.VRDAdminText('Current release: ', '当前资源版本：') + (data.current.releaseId || window.VRDAdminText('None', '无'));
        document.getElementById('releases').replaceChildren(...data.releases.map(release => {
            if (window.VRDAdminShell) return window.VRDAdminShell.releaseRow(release);
            const item = document.createElement('li');
            item.textContent = `${release.createdAt} · ${release.cameraCount} · ${release.id}`;
            const button = document.createElement('button');
            button.className = 'button';
            button.type = 'button';
            button.textContent = window.VRDAdminText('Restore this release', '恢复此资源版本');
            button.disabled = release.id === data.current.releaseId;
            button.addEventListener('click', () => releaseAction('rollback', { targetId: release.id }, button));
            item.append(button);
            const inspect = document.createElement('button');
            inspect.type = 'button';
            inspect.className = 'button';
            inspect.textContent = window.VRDAdminText('Preview this release', '预览此资源版本');
            inspect.addEventListener('click', () => inspectRelease(release.id));
            item.append(inspect);
            return item;
        }));
    } catch (error) { status.textContent = error.message; }
}

async function releaseAction(action, data, button) {
    if (releaseBusy) return;
    releaseBusy = true;
    button.disabled = true;
    try {
        const response = await fetch('/api/admin/releases/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, expectedToken: releaseToken }) });
        const result = await response.json();
        if (response.status === 401) show(false);
        if (!response.ok) throw new Error(result.error);
        await loadReleases();
        status.textContent = window.VRDAdminText('Local resource release updated. Website unchanged.', '本地资源版本已更新，线上网站未改变。');
    } catch (error) { status.textContent = error.message; await loadReleases(); }
    finally { releaseBusy = false; if (button.isConnected) button.disabled = false; updateSelection(); }
}
function updateSelection() {
    const count = selectedCameraIds.size;
    document.getElementById('release-selection').textContent = window.VRDAdminText(`Selected devices: ${count}`, `已选择 ${count} 台设备`);
    document.getElementById('publish-resources').disabled = releaseBusy || count === 0 || count > 100;
    window.dispatchEvent(new CustomEvent('vrd:adminselection', { detail: [...selectedCameraIds] }));
}
document.getElementById('publish-resources').addEventListener('click', event => {
    const cameraIds = [...selectedCameraIds];
    if (!cameraIds.length) return;
    releaseAction('publish', { cameraIds, cameraRevisions: Object.fromEntries(cameraIds.map(id => [id, cameraRevisions.get(id)])) }, event.currentTarget);
});

async function inspectRelease(id) {
    const panel = document.getElementById('release-preview');
    panel.hidden = true;
    try {
        const response = await fetch('/api/admin/releases/' + encodeURIComponent(id), { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (session.hidden) return;
        inspectedReleaseId = id;
        document.getElementById('release-preview-title').textContent = window.VRDAdminText('Resource version: ', '资源版本：') + id;
        document.getElementById('release-cameras').replaceChildren(...data.release.cameras.map(camera => {
            const item = document.createElement('li');
            item.textContent = `${camera.brand} ${camera.model} · ${camera.horizontalFov === undefined ? '' : camera.horizontalFov + '° · '}${camera.width} × ${camera.depth} × ${camera.height} mm`;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'button';
            button.textContent = window.VRDAdminText('Preview camera in this release', '预览此版本中的摄像机');
            button.addEventListener('click', () => previewCamera(camera.id, id));
            item.append(button);
            return item;
        }));
        panel.hidden = false;
    } catch (error) { status.textContent = error.message; }
}

async function previewCamera(id, releaseId) {
    const panel = document.getElementById('saved-preview');
    panel.hidden = true;
    try {
        const path = releaseId ? '/api/admin/releases/' + encodeURIComponent(releaseId) + '/cameras/' : '/api/admin/devices/';
        const response = await fetch(path + encodeURIComponent(id), { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        const camera = data.camera;
        if (session.hidden) return;
        previewId = id;
        previewReleaseId = releaseId;
        document.getElementById('saved-context').textContent = releaseId ? window.VRDAdminText('Saved snapshot: ', '已保存快照：') + releaseId : window.VRDAdminText('Device draft', '设备草稿');
        document.getElementById('saved-title').textContent = camera.brand + ' ' + camera.model;
        document.getElementById('saved-specifications').textContent = window.VRDAdminText(`${camera.width} × ${camera.depth} × ${camera.height} mm (width × depth × height). ${camera.horizontalFov}° horizontal. Mode: ${camera.mode}.`, `${camera.width} × ${camera.depth} × ${camera.height} 毫米（宽 × 深 × 高）。水平视场角 ${camera.horizontalFov}°。模式：${camera.mode}。`);
        const missing = window.VRDAdminText('Not provided', '未填写');
        const hasCamera = (camera.deviceType || 'camera') === 'camera' || camera.hasCamera === true;
        document.getElementById('coverage-preview-note').textContent = hasCamera ? window.VRDAdminText('Complete camera parameters can be previewed in the original editor from the device list.', '构图参数完整后，可从设备列表打开原编辑器预览。') : window.VRDAdminText('Device information and images only. No coverage calculation is performed for this device.', '此设备仅展示资料与图片，未进行覆盖计算。');
        if (!hasCamera) document.getElementById('saved-specifications').textContent = `${camera.width} × ${camera.depth} × ${camera.height} mm`;
        if (hasCamera) document.getElementById('saved-specifications').textContent += window.VRDAdminText(` Telephoto HFOV: ${camera.teleHorizontalFov ?? missing}°. Framing distances: ${camera.onePersonDistance ?? missing} m / ${camera.twoPersonDistance ?? missing} m.`, ` 远摄水平角：${camera.teleHorizontalFov ?? missing}°。构图距离：${camera.onePersonDistance ?? missing} 米／${camera.twoPersonDistance ?? missing} 米。`);
        document.getElementById('saved-source').textContent = window.VRDAdminText('Specification source: ', '规格来源：') + camera.source;
        for (const role of ['top', 'thumbnail']) {
            const image = camera.images[role];
            document.getElementById('saved-' + role).src = `data:${image.type};base64,${image.base64}`;
        }
        panel.hidden = false;
        panel.scrollIntoView({ block: 'start', behavior: 'auto' });
        window.dispatchEvent(new Event('vrd:adminpreview'));
    } catch (error) { status.textContent = error.message; }
}

const cameraForm = document.getElementById('camera');
const imageUrls = new Map();
function updateDeviceFields() {
    const type = cameraForm.elements.deviceType.value;
    document.getElementById('has-camera-field').hidden = type !== 'videoEndpoint';
    document.getElementById('display-diagonal-field').hidden = type !== 'display';
    cameraForm.elements.diagonalInches.disabled = type !== 'display';
    const hasCamera = type === 'camera' || (type === 'videoEndpoint' && cameraForm.elements.hasCamera.checked);
    cameraForm.querySelectorAll('[data-camera-only]').forEach(element => { element.hidden = !hasCamera; });
    for (const name of ['mode', 'horizontalFov', 'teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance']) {
        const input = cameraForm.elements[name];
        input.closest('label').hidden = !hasCamera;
        input.disabled = !hasCamera;
        input.required = hasCamera && ['mode', 'horizontalFov'].includes(name);
    }
}
cameraForm.elements.deviceType.addEventListener('change', updateDeviceFields);
cameraForm.elements.hasCamera.addEventListener('change', updateDeviceFields);
function resetCameraForm() {
    editingCamera = undefined;
    cameraForm.reset();
    cameraForm.elements.deviceType.disabled = false;
    updateDeviceFields();
    document.getElementById('edit-context').textContent = '';
    document.getElementById('cancel-edit').hidden = true;
    for (const role of ['top', 'thumbnail']) {
        cameraForm.elements[role].required = true;
        if (imageUrls.has(role)) URL.revokeObjectURL(imageUrls.get(role));
        imageUrls.delete(role);
        document.getElementById('preview-' + role).hidden = true;
        document.getElementById('preview-' + role).removeAttribute('src');
    }
}
document.getElementById('cancel-edit').addEventListener('click', resetCameraForm);
async function editCamera(id) {
    try {
        const response = await fetch('/api/admin/devices/' + encodeURIComponent(id), { cache: 'no-store' });
        if (response.status === 401) { show(false); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (session.hidden) return;
        resetCameraForm();
        editingCamera = data.camera;
        cameraForm.elements.deviceType.value = editingCamera.deviceType || 'camera';
        cameraForm.elements.deviceType.disabled = true;
        cameraForm.elements.hasCamera.checked = editingCamera.hasCamera === true;
        updateDeviceFields();
        for (const field of ['brand', 'model', 'mode', 'source', 'width', 'depth', 'height', 'horizontalFov', 'teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance', 'diagonalInches']) cameraForm.elements[field].value = editingCamera[field] ?? '';
        for (const role of ['top', 'thumbnail']) {
            cameraForm.elements[role].required = false;
            const image = editingCamera.images[role];
            document.getElementById('preview-' + role).src = `data:${image.type};base64,${image.base64}`;
            document.getElementById('preview-' + role).hidden = false;
        }
        document.getElementById('edit-context').textContent = window.VRDAdminText('Editing draft. Leave images unchanged to keep them. Revision: ', '正在编辑草稿。不选择新图片则保留原图。修订号：') + (editingCamera.revision || 1);
        document.getElementById('cancel-edit').hidden = false;
        cameraForm.scrollIntoView({ block: 'start' });
        window.dispatchEvent(new Event('vrd:adminedit'));
    } catch (error) { status.textContent = error.message; }
}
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
        data.deviceType = cameraForm.elements.deviceType.value;
        data.hasCamera = data.deviceType === 'camera' || (data.deviceType === 'videoEndpoint' && cameraForm.elements.hasCamera.checked);
        for (const field of ['width', 'depth', 'height']) data[field] = Number(data[field]);
        if (data.hasCamera) data.horizontalFov = Number(data.horizontalFov);
        for (const field of ['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance', 'diagonalInches']) {
            if (data[field] === '' || data[field] === undefined) delete data[field];
            else data[field] = Number(data[field]);
        }
        data.images = {};
        for (const role of ['top', 'thumbnail']) { data.images[role] = data[role]?.size ? await encodeImage(data[role]) : editingCamera?.images[role]; delete data[role]; }
        const path = editingCamera ? '/api/admin/devices/' + encodeURIComponent(editingCamera.id) + '/update' : '/api/admin/devices';
        if (editingCamera) data.expectedRevision = editingCamera.revision || 1;
        const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const result = await response.json();
        if (response.status === 401) show(false);
        if (!response.ok) throw new Error(result.error);
        resetCameraForm();
        await loadCameras();
        status.textContent = 'Device draft saved. It has not been published.';
        window.dispatchEvent(new Event('vrd:adminsaved'));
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
