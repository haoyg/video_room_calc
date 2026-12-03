(async () => {
    const id = new URLSearchParams(location.search).get('camera');
    const notice = document.createElement('p');
    notice.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:10000;margin:0;padding:12px;background:var(--mds-color-theme-background-solid-primary-normal);color:var(--mds-color-theme-text-primary-normal)';
    document.body.append(notice);
    try {
        const response = await fetch('/api/admin/cameras/' + encodeURIComponent(id), { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        const camera = data.camera;
        const deadline = Date.now() + 15000;
        while (firstLoad || isLoadingTemplate) {
            if (Date.now() > deadline) throw new Error('编辑器初始化超时，请重试。');
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        if (!['teleHorizontalFov', 'onePersonDistance', 'twoPersonDistance'].every(field => typeof camera[field] === 'number' && camera[field] > 0)) throw new Error('请先补齐远摄水平角和单人、双人构图距离。');
        const device = { id: camera.id, name: camera.brand + ' ' + camera.model, parentGroup: 'videoDevices', cameraOnly: true, width: camera.width, depth: camera.depth, height: camera.height, wideHorizontalFOV: camera.horizontalFov, teleHorizontalFOV: camera.teleHorizontalFov, onePersonDistance: camera.onePersonDistance, twoPersonDistance: camera.twoPersonDistance, topImage: '../../api/admin/images/' + camera.id + '/top', frontImage: '../../api/admin/images/' + camera.id + '/thumbnail' };
        for (let code = 0; code < 676; code++) {
            const key = String.fromCharCode(65 + Math.floor(code / 26), 65 + code % 26);
            if (!keyIdObj[key]) { device.key = key; break; }
        }
        if (!device.key) throw new Error('No temporary catalogue key available.');
        allDeviceTypes[device.id] = device;
        idKeyObj[device.id] = device.key;
        keyIdObj[device.key] = { groupName: 'videoDevices', data_deviceid: device.id, name: device.name, width: device.width, height: device.depth };
        for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        resetRoomObj();
        roomObj.unit = 'meters';
        unit = 'meters';
        roomObj.room.roomWidth = 6;
        roomObj.room.roomLength = 8;
        drawRoom(true, true);
        const attrs = { id: crypto.randomUUID(), data_deviceid: device.id, x: 3, y: 1, rotation: 0 };
        roomObj.items.push(attrs);
        roomObjItemsMap.set(attrs.id, attrs);
        insertShapeItem(device.id, 'videoDevices', attrs, attrs.id, true);
        history.replaceState(null, '', '/api/admin/editor-preview?camera=' + encodeURIComponent(id));
        const blocked = ['btnModalWorkspace', 'btnPocCloudLogin', 'btnPocCloudAvatar'];
        document.getElementById('ContainerHeader').querySelectorAll('button').forEach(button => { if (button.getAttribute('onclick')?.match(/openNewRoomDialog|openSaveDialog/) || blocked.includes(button.id)) button.disabled = true; });
        addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && ['s', 'e', 'i'].includes(event.key.toLowerCase())) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
        addEventListener('contextmenu', event => { event.preventDefault(); event.stopImmediatePropagation(); }, true);
        notice.textContent = '管理员摄像机预览。使用原编辑器与原计算公式，预览数据不会写入已有设计，也不会发布到前台。';
    } catch (error) { notice.textContent = error.message; }
})();
