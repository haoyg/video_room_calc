window.VRC = window.VRC || {};
window.VRC.publishedDevices = {
    register() {
        const catalog = window.VRCPublishedCatalog;
        if (!catalog || catalog.schemaVersion !== 1 || !Array.isArray(catalog.devices)) return;
        const groups = { videoDevices, microphones, displays };
        const existing = Object.values(groups).flat();
        const ids = new Set(existing.map(device => device.id));
        const keys = new Set(existing.map(device => device.key));
        const accepted = [];
        for (const device of catalog.devices) {
            if (!groups[device.parentGroup] || ids.has(device.id) || keys.has(device.key)) { console.error('Published device catalogue conflicts with built in resources. Built in resources remain available.'); return; }
            ids.add(device.id); keys.add(device.key); accepted.push(device);
        }
        for (const device of accepted) groups[device.parentGroup].push(device);
    },
    renderMenu() {
            const catalog = window.VRCPublishedCatalog;
            const menu = document.getElementById('Cameras');
            if (!menu || !Array.isArray(catalog?.activeIds) || !catalog.activeIds.length) return;
            document.getElementById('publishedDeviceSection')?.remove();
            const section = document.createElement('section');
            section.id = 'publishedDeviceSection';
            const heading = document.createElement('h3');
            heading.textContent = 'Published devices';
            const container = document.createElement('div');
            container.id = 'publishedDeviceMenu';
            container.className = 'containerItems';
            section.append(heading, container); menu.prepend(section);
            createItemsOnMenu(container.id, catalog.activeIds.filter(id => allDeviceTypes[id]));
    }
};
