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
    renderDetails(device) {
        document.getElementById('publishedDeviceDetails')?.remove();
        if (!device?.specificationSource || !device.revision) return;
        const url = new URL(device.specificationSource, location.href);
        if (!['http:', 'https:'].includes(url.protocol)) return;
        const chinese = document.documentElement.lang.startsWith('zh');
        const details = document.createElement('div');
        details.id = 'publishedDeviceDetails';
        details.append(chinese ? '修订版本 ' : 'Revision ', String(device.revision), ' · ');
        const link = document.createElement('a');
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = chinese ? '规格来源' : 'Specification source';
        details.append(link);
        document.getElementById('itemNameDiv').append(details);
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
