window.VRC.designBrief = {
    open() {
        const chinese = document.documentElement.lang.startsWith('zh');
        const label = (en, zh) => chinese ? zh : en;
        const report = window.open('', '_blank');
        if (!report) {
            alert(label('Allow pop-ups to open the design brief.', '请允许弹出窗口以打开设计简报。'));
            return;
        }
        const doc = report.document;
        const title = label('Design Brief', '设计简报');
        doc.title = title;
        doc.documentElement.lang = document.documentElement.lang;
        function add(parent, tag, content) {
            const element = doc.createElement(tag);
            if (content !== undefined) element.textContent = content;
            parent.append(element);
            return element;
        }
        add(doc.head, 'style', `
            @page { size: A4; margin: 12mm; }
            body { font: 14px/1.4 system-ui, sans-serif; color: #182532; margin: 24px auto; max-width: 180mm; padding: 0 16px; }
            h1, h2, p { margin: 0 0 8px; }
            h2 { font-size: 16px; margin-top: 14px; }
            img { width: 100%; height: auto; max-height: 112mm; object-fit: contain; }
            table { width: 100%; border-collapse: collapse; }
            th, td { padding: 4px 6px; border-bottom: 1px solid #c9d4df; text-align: left; }
            tr { break-inside: avoid; }
            button { background: #005eae; color: white; padding: 8px 14px; border: 0; border-radius: 4px; margin-bottom: 14px; cursor: pointer; }
            @media print { body { margin: 0; padding: 0; font-size: 10pt; } button { display: none; } }
        `);
        const button = add(doc.body, 'button', label('Print / Save as PDF', '打印／另存为 PDF'));
        button.onclick = () => report.print();
        add(doc.body, 'h1', title);
        add(doc.body, 'p', roomObj.name || label('Untitled room', '未命名房间'));
        const { roomWidth, roomLength } = roomObj.room;
        const units = roomObj.unit === 'feet' ? 'ft' : 'm';
        add(doc.body, 'p', `${roomWidth} × ${roomLength} ${units} · ${new Date().toLocaleDateString(doc.documentElement.lang)}`);
        const transformerVisible = tr.visible();
        const attributionVisible = txtAttribution.visible();
        try {
            tr.hide();
            txtAttribution.show();
            const image = add(doc.body, 'img');
            image.alt = label('Current room plan and visible overlays', '当前房间俯视图与可见覆盖层');
            image.src = stage.toDataURL({ pixelRatio: 2 });
        } catch (error) {
            console.error(error);
            add(doc.body, 'p', label('Room image could not be captured.', '无法截取房间图。'));
        } finally {
            tr.visible(transformerVisible);
            txtAttribution.visible(attributionVisible);
        }
        add(doc.body, 'h2', label('Equipment', '设备清单'));
        const equipment = new Map();
        for (const item of roomObj.items) {
            const device = allDeviceTypes[item.data_deviceid];
            if (!['videoDevices', 'microphones', 'displays'].includes(device?.parentGroup)) continue;
            equipment.set(device, (equipment.get(device) || 0) + 1);
        }
        const table = add(doc.body, 'table');
        const heading = add(add(table, 'thead'), 'tr');
        for (const text of [label('Model', '型号'), label('Qty', '数量'), label('Revision', '修订'), label('Source', '来源')]) {
            add(heading, 'th', text).scope = 'col';
        }
        const body = add(table, 'tbody');
        for (const [device, quantity] of equipment) {
            const row = add(body, 'tr');
            add(row, 'td', device.name.replace(/^_/, '').replace(/\*+$/, ''));
            add(row, 'td', quantity);
            add(row, 'td', device.revision ?? '—');
            const source = add(row, 'td');
            if (/^https?:\/\//i.test(device.specificationSource || '')) {
                add(source, 'a', label('Specifications', '规格书')).href = device.specificationSource;
            } else {
                source.textContent = label('Unrecorded', '未记录');
            }
        }
        add(doc.body, 'h2', label('Items to verify on site', '现场待确认'));
        add(doc.body, 'p', label('Confirm room dimensions, equipment mounting positions and camera framing in the intended picture mode.', '核对房间尺寸、设备安装位置和目标画面模式下的实际构图。'));
    }
};
