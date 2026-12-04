(() => {
    const t = (en, zh) => window.VRDAdminText(en, zh);
    const hasCoverage = device => (device.deviceType || 'camera') === 'camera' || device.hasCamera === true;
    const isReady = device => !hasCoverage(device) || ['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance'].every(field => typeof device[field] === 'number' && device[field] > 0);
    const typeLabels = { camera: ['Camera', '摄像机'], videoEndpoint: ['Video endpoint', '视频终端'], microphone: ['Microphone', '麦克风'], speaker: ['Speaker', '扬声器'], display: ['Display', '显示器'] };
    const main = document.querySelector('main');
    const session = document.getElementById('session');
    const node = (tag, text, className) => {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        if (className) element.className = className;
        return element;
    };
    const button = (en, zh, action) => {
        const element = node('button', t(en, zh), 'button');
        element.type = 'button';
        element.addEventListener('click', action);
        return element;
    };
    const field = (parent, en, zh, control) => {
        const label = node('label', t(en, zh));
        label.append(control);
        parent.append(label);
        return control;
    };
    const select = entries => {
        const element = node('select');
        for (const [value, label] of entries) {
            const option = node('option', label);
            option.value = value;
            if (value === label) option.dataset.userContent = '';
            element.append(option);
        }
        return element;
    };
    const table = (parent, labels) => {
        const wrapper = node('div', undefined, 'admin-table-wrap');
        const element = node('table', undefined, 'admin-table');
        const head = node('thead');
        const row = node('tr');
        for (const label of labels) { const cell = node('th', label); cell.scope = 'col'; row.append(cell); }
        head.append(row);
        const body = node('tbody');
        element.append(head, body);
        wrapper.append(element);
        parent.append(wrapper);
        return body;
    };
    const cell = (row, text) => { const element = node('td', text); element.dataset.userContent = ''; row.append(element); return element; };
    const formatDate = value => new Date(value).toLocaleString(document.documentElement.lang);
    const panels = new Map();
    const names = { overview: ['Overview', '概览'], cameras: ['Devices', '设备管理'], images: ['Images', '图片管理'], releases: ['Releases', '发布历史'], activity: ['Activity', '操作记录'], settings: ['Settings', '设置'], editor: ['Device editor', '设备编辑'] };
    const nav = node('nav', undefined, 'admin-nav');
    nav.setAttribute('aria-label', t('Administration navigation', '后台导航'));
    const workspace = node('div', undefined, 'admin-workspace');
    const title = node('h1');
    workspace.append(title);
    session.append(workspace);
    function panel(key) {
        const element = node('section', undefined, 'admin-panel');
        element.dataset.view = key;
        panels.set(key, element);
        workspace.append(element);
        return element;
    }
    let active = 'overview';
    let dirty = false;
    let cameras = [];
    let releases = { releases: [], current: { releaseId: null } };
    let cameraPage = 1;
    const overview = panel('overview');
    const cameraPanel = panel('cameras');
    const imagePanel = panel('images');
    const releasePanel = panel('releases');
    const activityPanel = panel('activity');
    const settingsPanel = panel('settings');
    const editor = panel('editor');
    function navigate(key, force = false) {
        if (!force && active === 'editor' && dirty && key !== 'editor' && !confirm(t('Discard unsaved changes?', '放弃尚未保存的修改？'))) return false;
        if (key !== 'editor') dirty = false;
        active = key;
        for (const [name, element] of panels) element.hidden = name !== key;
        for (const control of nav.querySelectorAll('button')) control.setAttribute('aria-current', control.dataset.view === key ? 'page' : 'false');
        title.textContent = t(...names[key]);
        if (key === 'images') loadImages();
        if (key === 'activity') loadActivity();
        if (key === 'settings') loadSettings();
        if (key === 'cameras') renderCameras();
        if (key === 'overview') renderOverview();
        return true;
    }
    for (const key of Object.keys(names).filter(key => key !== 'editor')) {
        const control = button(...names[key], () => navigate(key));
        control.dataset.view = key;
        nav.append(control);
    }
    const header = document.querySelector('.ContainerHeader');
    header.append(document.querySelector('label[for="language"]'), document.getElementById('language'));
    const logout = document.getElementById('logout');
    logout.hidden = true;
    header.append(logout);
    document.getElementById('login').prepend(node('h1', t('Administrator sign in', '管理员登录')));
    const oldHeading = main.querySelector(':scope > h1');
    oldHeading?.remove();
    const cameraForm = document.getElementById('camera');
    editor.append(cameraForm);
    editor.prepend(node('p', t('Save a draft, preview it, then select it for a local resource release.', '先保存草稿并预览，再选择要纳入本地资源版本的设备。')));
    cameraForm.addEventListener('input', () => { dirty = true; });
    cameraForm.addEventListener('change', () => { dirty = true; });
    const cancel = document.getElementById('cancel-edit');
    cancel.hidden = false;
    cancel.addEventListener('click', event => {
        if (dirty && !confirm(t('Discard unsaved changes?', '放弃尚未保存的修改？'))) { event.stopImmediatePropagation(); return; }
        dirty = false; navigate('cameras', true);
    });
    const releaseSection = document.getElementById('publish-resources').closest('section');
    releasePanel.append(releaseSection);
    const selectionList = node('ul');
    selectionList.setAttribute('aria-label', t('Selected resource revisions', '待发布的资源修订'));
    document.getElementById('release-selection').after(selectionList);
    const releaseTools = node('div', undefined, 'admin-toolbar');
    const releaseSearch = field(releaseTools, 'Search releases', '搜索资源版本', node('input'));
    releaseSearch.type = 'search';
    releaseTools.append(button('Refresh history', '刷新历史', () => loadReleases()));
    const oldReleases = document.getElementById('releases');
    oldReleases.before(releaseTools);
    const releaseTableHost = node('div'); oldReleases.before(releaseTableHost); oldReleases.remove();
    const releaseBody = table(releaseTableHost, [t('Published', '发布时间'), t('Version', '版本'), t('Device count', '设备数量'), t('State', '状态'), t('Actions', '操作')]);
    releaseBody.id = 'releases';
    let releasePage = 1;
    const releasePager = node('div', undefined, 'admin-toolbar');
    const releaseInfo = node('span');
    const releasePrevious = button('Previous', '上一页', () => { releasePage--; renderReleases(); });
    const releaseNext = button('Next', '下一页', () => { releasePage++; renderReleases(); });
    releasePager.append(releasePrevious, releaseInfo, releaseNext); releaseTableHost.after(releasePager);
    function releaseRow(release) {
        const row = node('tr'); cell(row, formatDate(release.createdAt)); const id = cell(row, release.id); id.title = release.hash;
        cell(row, String(release.cameraCount)); cell(row, release.id === releases.current.releaseId ? t('Current', '当前版本') : t('Historical', '历史版本'));
        const actions = cell(row); const restore = button('Restore', '恢复', event => { if (confirm(t('Restore this resource version? The public website remains unchanged.', '恢复此资源版本？公网网站不会改变。'))) releaseAction('rollback', { targetId: release.id }, event.currentTarget); });
        restore.disabled = release.id === releases.current.releaseId;
        actions.append(button('Preview', '预览', () => inspectRelease(release.id)), restore); return row;
    }
    function renderReleases() {
        const query = releaseSearch.value.toLowerCase();
        const filtered = releases.releases.filter(release => [release.id, release.createdAt].join(' ').toLowerCase().includes(query));
        const pages = Math.max(1, Math.ceil(filtered.length / 10)); releasePage = Math.max(1, Math.min(releasePage, pages));
        releaseBody.replaceChildren(...filtered.slice((releasePage - 1) * 10, releasePage * 10).map(releaseRow));
        releaseInfo.textContent = t(`${filtered.length} releases, page ${releasePage}/${pages}`, `共 ${filtered.length} 个版本，第 ${releasePage}／${pages} 页`);
        releasePrevious.disabled = releasePage <= 1; releaseNext.disabled = releasePage >= pages;
    }
    releaseSearch.addEventListener('input', () => { releasePage = 1; renderReleases(); });
    const sourceEditorLink = session.querySelector('a[href="/RoomCalculator.html"]');
    if (sourceEditorLink) nav.append(sourceEditorLink);
    const preview = document.getElementById('saved-preview');
    const previewDialog = node('dialog', undefined, 'admin-preview-dialog');
    previewDialog.setAttribute('aria-label', t('Device preview', '设备预览'));
    previewDialog.append(button('Close preview', '关闭预览', () => previewDialog.close()), preview);
    main.append(previewDialog);
    const oldList = document.getElementById('cameras');
    oldList.remove();
    const tools = node('div', undefined, 'admin-toolbar');
    const search = field(tools, 'Search', '搜索', node('input'));
    search.type = 'search';
    search.placeholder = t('Brand, model, mode or ID', '品牌、型号、模式或 ID');
    const brand = field(tools, 'Brand', '品牌', select([['', t('All brands', '全部品牌')]]));
    const deviceType = field(tools, 'Device type', '设备类型', select([['', t('All types', '全部类型')], ...Object.entries(typeLabels).map(([value, labels]) => [value, t(...labels)])]));
    const state = field(tools, 'Status', '状态', select([['draft', t('Active drafts', '使用中的草稿')], ['archived', t('Archived', '已归档')], ['', t('All statuses', '全部状态')]]));
    const sort = field(tools, 'Sort', '排序', select([['latest', t('Recently updated', '最近更新')], ['model', t('Model', '型号')], ['brand', t('Brand', '品牌')]]));
    const newDevice = button('New device', '新增设备', () => { if (navigate('editor')) { resetCameraForm(); dirty = false; cancel.hidden = false; } });
    newDevice.classList.add('admin-primary');
    tools.append(newDevice);
    tools.append(button('Refresh', '刷新', () => loadCameras()));
    cameraPanel.append(tools);
    const bulk = node('div', undefined, 'admin-toolbar');
    bulk.append(button('Select this page', '勾选本页', () => { visibleCameras().forEach(camera => { if (camera.status !== 'archived' && isReady(camera)) selectedCameraIds.add(camera.id); }); renderCameras(); updateSelection(); }), button('Clear selection', '清空勾选', () => { selectedCameraIds.clear(); renderCameras(); updateSelection(); }), button('Review release', '前往发布核对', () => navigate('releases')));
    cameraPanel.append(bulk);
    const cameraBody = table(cameraPanel, [t('Select', '选择'), t('Device', '设备'), t('Device type', '设备类型'), t('Specifications', '规格'), t('Status / revision', '状态／修订'), t('Updated', '更新时间'), t('Actions', '操作')]);
    cameraBody.id = 'cameras';
    const pager = node('div', undefined, 'admin-toolbar');
    const pageInfo = node('span');
    const previous = button('Previous', '上一页', () => { cameraPage--; renderCameras(); });
    const next = button('Next', '下一页', () => { cameraPage++; renderCameras(); });
    const pageSize = select([['10', '10'], ['25', '25'], ['50', '50']]);
    pager.append(previous, pageInfo, next);
    field(pager, 'Rows per page', '每页条数', pageSize);
    cameraPanel.append(pager);
    const empty = node('p');
    cameraPanel.append(empty);
    function filteredCameras() {
        const query = search.value.trim().toLowerCase();
        return cameras.filter(camera => (!query || [camera.brand, camera.model, camera.mode, camera.id].join(' ').toLowerCase().includes(query)) && (!brand.value || camera.brand === brand.value) && (!deviceType.value || (camera.deviceType || 'camera') === deviceType.value) && (!state.value || (camera.status || 'draft') === state.value))
            .sort((a, b) => sort.value === 'latest' ? (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt) : a[sort.value].localeCompare(b[sort.value]));
    }
    function visibleCameras() { const size = Number(pageSize.value); return filteredCameras().slice((cameraPage - 1) * size, cameraPage * size); }
    function cameraRow(camera) {
        const ready = isReady(camera);
        const row = node('tr');
        const checkbox = node('input');
        checkbox.type = 'checkbox';
        checkbox.dataset.cameraId = camera.id;
        checkbox.checked = selectedCameraIds.has(camera.id);
        checkbox.disabled = camera.status === 'archived' || !ready;
        checkbox.setAttribute('aria-label', t('Include device: ', '选择设备：') + camera.brand + ' ' + camera.model);
        checkbox.addEventListener('change', () => { if (checkbox.checked) selectedCameraIds.add(camera.id); else selectedCameraIds.delete(camera.id); updateSelection(); });
        cell(row).append(checkbox);
        const identity = cell(row);
        identity.append(node('strong', camera.brand + ' ' + camera.model), node('small', camera.id));
        cell(row, t(...typeLabels[camera.deviceType || 'camera']));
        cell(row, `${hasCoverage(camera) ? camera.horizontalFov + '° · ' : ''}${camera.width} × ${camera.depth} × ${camera.height} mm`).append(node('small', camera.mode));
        cell(row, `${camera.status === 'archived' ? t('Archived', '已归档') : ready ? t('Ready draft', '资料完整的草稿') : t('Parameters required', '待补齐参数')} · r${camera.revision || 1}`);
        cell(row, formatDate(camera.updatedAt || camera.createdAt));
        const actions = cell(row);
        actions.append(button('Preview', '预览', () => previewCamera(camera.id)), button('Edit', '编辑', () => {
            if (active === 'editor' && dirty && !confirm(t('Discard unsaved changes?', '放弃尚未保存的修改？'))) return;
            editCamera(camera.id);
        }), button(camera.status === 'archived' ? 'Restore' : 'Archive', camera.status === 'archived' ? '恢复' : '归档', () => archiveCamera(camera)));
        if (ready && hasCoverage(camera)) {
            const originalEditor = node('a', t('Preview in editor', '在原编辑器中预览'));
            originalEditor.href = '/api/admin/editor-preview?camera=' + encodeURIComponent(camera.id);
            originalEditor.target = '_blank';
            originalEditor.rel = 'noopener';
            actions.append(originalEditor);
        }
        return row;
    }
    function renderCameras() {
        const count = filteredCameras().length;
        const pages = Math.max(1, Math.ceil(count / Number(pageSize.value)));
        cameraPage = Math.max(1, Math.min(cameraPage, pages));
        cameraBody.replaceChildren(...visibleCameras().map(cameraRow));
        pageInfo.textContent = t(`Page ${cameraPage} / ${pages}, ${count} cameras`, `第 ${cameraPage}／${pages} 页，共 ${count} 台`);
        previous.disabled = cameraPage <= 1;
        next.disabled = cameraPage >= pages;
        empty.textContent = count ? '' : t('No devices match. Change filters or add a device.', '没有符合条件的设备，请调整筛选或新增设备。');
    }
    for (const control of [search, brand, deviceType, state, sort, pageSize]) control.addEventListener(control === search ? 'input' : 'change', () => { cameraPage = 1; renderCameras(); });
    async function api(path, data) {
        const response = await fetch('/api/admin/' + path, { cache: 'no-store', ...(data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}) });
        const result = await response.json();
        if (response.status === 401) { show(false); throw new Error(t('Session expired. Sign in again.', '登录已过期，请重新登录。')); }
        if (!response.ok) throw new Error(result.error);
        return result;
    }
    async function archiveCamera(camera) {
        const archived = camera.status === 'archived';
        if (!confirm(t(`${archived ? 'Restore' : 'Archive'} ${camera.brand} ${camera.model}? Historical releases are retained.`, `确认${archived ? '恢复' : '归档'} ${camera.brand} ${camera.model}？历史版本会保留。`))) return;
        try {
            await api('devices/' + camera.id + '/' + (archived ? 'restore' : 'archive'), { expectedRevision: camera.revision || 1 });
            selectedCameraIds.delete(camera.id);
            await loadCameras();
            document.getElementById('status').textContent = t('Device status updated.', '设备状态已更新。');
        } catch (error) { document.getElementById('status').textContent = error.message; }
    }
    function renderOverview() {
        overview.replaceChildren();
        const stats = node('dl', undefined, 'admin-stats');
        for (const [label, value] of [[t('Active devices', '使用中的设备'), cameras.filter(camera => camera.status !== 'archived').length], [t('Archived devices', '已归档设备'), cameras.filter(camera => camera.status === 'archived').length], [t('Image references', '图片引用'), cameras.reduce((sum, camera) => sum + camera.imageRoles.length, 0)], [t('Saved releases', '历史资源版本'), releases.releases.length]]) {
            const entry = node('div'); entry.append(node('dt', label), node('dd', String(value))); stats.append(entry);
        }
        overview.append(stats, node('h2', t('Current resource version', '当前资源版本')), node('p', releases.current.releaseId || t('No resource version published.', '尚未发布资源版本。')), node('p', t('Local management only. The public editor catalogue is not connected.', '当前为本地资源管理，尚未连接公网编辑器目录。')));
        overview.append(button('Manage devices', '管理设备', () => navigate('cameras')), button('Review releases', '查看发布历史', () => navigate('releases')));
    }
    let imageData = [];
    let imagePage = 1;
    const imageTools = node('div', undefined, 'admin-toolbar');
    const imageSearch = field(imageTools, 'Search images', '搜索图片', node('input'));
    imageSearch.type = 'search';
    const imageType = field(imageTools, 'Format', '格式', select([['', t('All formats', '全部格式')], ['image/png', 'PNG'], ['image/jpeg', 'JPEG']]));
    const imageRole = field(imageTools, 'Usage', '用途', select([['', t('All usages', '全部用途')], ['top', t('Top view', '俯视图')], ['thumbnail', t('Menu thumbnail', '菜单缩略图')]]));
    imagePanel.append(node('p', t('Images are attached to camera revisions. Replace them through the camera editor. Historical snapshots retain their copies.', '图片随设备修订保存，通过编辑设备替换。历史快照保留原图。')), imageTools);
    const imageBody = table(imagePanel, [t('Related device', '关联设备'), t('Usage', '用途'), t('Format / size', '格式／大小'), t('Content hash', '内容哈希'), t('Actions', '操作')]);
    const imagePager = node('div', undefined, 'admin-toolbar');
    const imageInfo = node('span');
    const imagePrevious = button('Previous', '上一页', () => { imagePage--; renderImages(); });
    const imageNext = button('Next', '下一页', () => { imagePage++; renderImages(); });
    imagePager.append(imagePrevious, imageInfo, imageNext); imagePanel.append(imagePager);
    async function loadImages() {
        try { imageData = (await api('assets')).assets; if (!session.hidden) renderImages(); }
        catch (error) { document.getElementById('status').textContent = error.message; }
    }
    function renderImages() {
        const query = imageSearch.value.toLowerCase();
        const filtered = imageData.filter(asset => [asset.brand, asset.model, asset.hash].join(' ').toLowerCase().includes(query) && (!imageType.value || asset.type === imageType.value) && (!imageRole.value || asset.role === imageRole.value));
        const pages = Math.max(1, Math.ceil(filtered.length / 12)); imagePage = Math.max(1, Math.min(imagePage, pages));
        imageBody.replaceChildren(...filtered.slice((imagePage - 1) * 12, imagePage * 12).map(asset => {
            const row = node('tr'); const related = cell(row, asset.brand + ' ' + asset.model);
            const image = node('img'); image.src = '/api/admin/images/' + asset.cameraId + '/' + asset.role + '?revision=' + asset.revision; image.alt = asset.brand + ' ' + asset.model; image.loading = 'lazy'; image.className = 'admin-asset-thumbnail'; related.prepend(image);
            cell(row, asset.role === 'top' ? t('Top view', '俯视图') : t('Menu thumbnail', '菜单缩略图'));
            cell(row, `${asset.type} · ${(asset.size / 1024).toFixed(1)} KB`); const hash = cell(row, asset.hash.slice(0, 16) + '…'); hash.title = asset.hash;
            cell(row).append(button('Preview', '预览', () => previewCamera(asset.cameraId)), button('Replace in device', '在设备中替换', () => editCamera(asset.cameraId))); return row;
        }));
        imageInfo.textContent = t(`${filtered.length} image references, page ${imagePage}/${pages}`, `共 ${filtered.length} 个图片引用，第 ${imagePage}／${pages} 页`);
        imagePrevious.disabled = imagePage <= 1; imageNext.disabled = imagePage >= pages;
    }
    for (const control of [imageSearch, imageType, imageRole]) control.addEventListener(control === imageSearch ? 'input' : 'change', () => { imagePage = 1; renderImages(); });
    let events = [];
    let activityPage = 1;
    const activityTools = node('div', undefined, 'admin-toolbar');
    const activitySearch = field(activityTools, 'Search activity', '搜索操作记录', node('input'));
    activitySearch.type = 'search';
    activityTools.append(button('Refresh', '刷新', loadActivity)); activityPanel.append(activityTools, node('p', t('Records start when activity logging was added. One shared local administrator is recorded; passwords are never logged.', '记录从启用操作日志后开始。当前为共享本地管理员，日志不会记录密码。')));
    const activityBody = table(activityPanel, [t('Time', '时间'), t('Action', '操作'), t('Resource', '资源'), t('Revision', '修订'), t('Actor', '操作人')]);
    const activityInfo = node('span');
    const activityPrevious = button('Previous', '上一页', () => { activityPage--; renderActivity(); });
    const activityNext = button('Next', '下一页', () => { activityPage++; renderActivity(); });
    const activityPager = node('div', undefined, 'admin-toolbar'); activityPager.append(activityPrevious, activityInfo, activityNext); activityPanel.append(activityPager);
    const actionLabels = { 'session.login': ['Sign in', '登录'], 'session.logout': ['Sign out', '退出登录'], 'camera.create': ['Create device', '新增设备'], 'camera.update': ['Edit device', '编辑设备'], 'camera.archive': ['Archive device', '归档设备'], 'camera.restore': ['Restore device', '恢复设备'], 'release.publish': ['Publish resources', '发布资源'], 'release.rollback': ['Restore resources', '恢复资源版本'] };
    async function loadActivity() { try { events = (await api('activity')).events; if (!session.hidden) renderActivity(); } catch (error) { document.getElementById('status').textContent = error.message; } }
    function renderActivity() {
        const query = activitySearch.value.toLowerCase();
        const filtered = events.filter(event => [event.action, t(...(actionLabels[event.action] || [event.action, event.action])), event.resourceId].join(' ').toLowerCase().includes(query));
        const pages = Math.max(1, Math.ceil(filtered.length / 25)); activityPage = Math.max(1, Math.min(activityPage, pages));
        activityBody.replaceChildren(...filtered.slice((activityPage - 1) * 25, activityPage * 25).map(event => { const row = node('tr'); for (const value of [formatDate(event.time), t(...(actionLabels[event.action] || [event.action, event.action])), event.resourceId, event.revision || '', t('Local administrator', '本地管理员')]) cell(row, String(value)); return row; }));
        activityInfo.textContent = t(`${filtered.length} records, page ${activityPage}/${pages}`, `共 ${filtered.length} 条记录，第 ${activityPage}／${pages} 页`);
        activityPrevious.disabled = activityPage <= 1; activityNext.disabled = activityPage >= pages;
    }
    async function loadSettings() {
        try {
            const settings = await api('settings'); if (session.hidden) return;
            settingsPanel.replaceChildren();
            const details = node('dl', undefined, 'admin-settings');
            for (const [label, value] of [[t('Environment', '运行环境'), settings.mode === 'local-development' ? t('Local development', '本地开发') : t('Standard', '标准')], [t('Storage', '存储方式'), t('Local private files', '本地私有文件')], [t('Session lifetime', '会话有效期'), settings.sessionHours + t(' hours', ' 小时')], [t('Image limit', '图片大小限制'), settings.imageLimitMB + ' MB'], [t('Public editor connection', '公网编辑器接入'), t('Not connected', '未接入')], [t('Administrator', '管理员'), t('Shared local account', '共享本地账号')]]) { details.append(node('dt', label), node('dd', value)); }
            settingsPanel.append(details, node('p', t('Passwords and storage paths are configured locally and are never displayed here. Change language in the top bar.', '密码和存储路径通过本地配置管理，此处不显示。语言可在顶栏切换。')));
            const theme = field(settingsPanel, 'Theme', '主题', select([['system', t('System', '跟随系统')], ['light', t('Light', '浅色')], ['dark', t('Dark', '深色')]]));
            try { theme.value = localStorage.getItem('vrcTheme') || 'system'; } catch {}
            theme.addEventListener('change', () => { try { localStorage.setItem('vrcTheme', theme.value); window.dispatchEvent(new StorageEvent('storage', { key: 'vrcTheme', newValue: theme.value, storageArea: localStorage })); } catch {} });
        } catch (error) { document.getElementById('status').textContent = error.message; }
    }
    session.replaceChildren(nav, workspace);
    session.className = 'admin-layout';
    document.body.classList.add('resource-admin');
    main.append(document.getElementById('status'));
    window.VRDAdminShell = { cameraRow, releaseRow };
    window.addEventListener('vrd:admincameras', event => {
        cameras = event.detail;
        const previousBrand = brand.value; brand.replaceChildren(...select([['', t('All brands', '全部品牌')], ...[...new Set(cameras.map(camera => camera.brand))].sort().map(value => [value, value])]).options); brand.value = previousBrand;
        if (!brand.value) brand.value = '';
        queueMicrotask(() => { renderCameras(); renderOverview(); });
    });
    window.addEventListener('vrd:adminreleases', event => { releases = event.detail; renderOverview(); queueMicrotask(renderReleases); });
    window.addEventListener('vrd:adminselection', event => {
        selectionList.replaceChildren(...event.detail.map(id => { const camera = cameras.find(camera => camera.id === id); return node('li', camera ? `${camera.brand} ${camera.model} · r${camera.revision || 1}` : id); }));
    });
    window.addEventListener('vrd:adminpreview', () => { if (!previewDialog.open) previewDialog.showModal(); });
    window.addEventListener('vrd:adminedit', () => { dirty = false; navigate('editor', true); cancel.hidden = false; });
    window.addEventListener('vrd:adminsaved', () => { dirty = false; navigate('cameras', true); });
    window.addEventListener('vrd:adminsession', event => {
        logout.hidden = !event.detail; main.classList.toggle('admin-authenticated', event.detail);
        if (event.detail) navigate('overview', true);
        else { cameras = []; events = []; imageData = []; releases = { releases: [], current: { releaseId: null } }; cameraBody.replaceChildren(); imageBody.replaceChildren(); activityBody.replaceChildren(); selectionList.replaceChildren(); dirty = false; if (previewDialog.open) previewDialog.close(); }
    });
    window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
    window.addEventListener('vrd:adminlanguagechange', () => { title.textContent = t(...names[active]); if (active === 'images') renderImages(); if (active === 'activity') renderActivity(); if (active === 'settings') loadSettings(); });
    navigate('overview', true);
})();
