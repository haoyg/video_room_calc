(() => {
    const dictionary = {
        'Video Room Calculator': '视频会议室计算器', 'Beta': '测试版',
        'New': '新建', 'Save': '保存', 'Undo': '撤销', 'Redo': '重做', 'Help': '帮助',
        'New Room or Template': '新建房间或模板', 'Save Files or Link': '保存文件或链接',
        'Undo [Ctrl-Z]': '撤销 [Ctrl-Z]', 'Redo [Ctrl-Y]': '重做 [Ctrl-Y]',
        'Theme': '主题', 'System': '跟随系统', 'Light': '浅色', 'Dark': '深色',
        '3D View': '三维视图', 'Open in Workspace Designer': '在 Workspace Designer 中打开',
        'Room': '房间', 'Floor': '楼层', 'Equipment': '设备', 'Layers': '图层', 'Details': '详情',
        'Room Setup': '房间设置', 'Floor Setup': '楼层设置', 'Default Walls': '默认墙体',
        'Background': '底图', 'Settings': '设置', 'Room name:': '房间名称：', 'Floor name:': '楼层名称：',
        'Unit (meters/feet):': '单位（米／英尺）：', 'Width:': '宽度：', 'Length:': '长度：',
        'Height:': '高度：', 'Room Height': '房间高度', 'Software Experience:': '软件平台：',
        'Default Software Experience:': '默认软件平台：', 'Remove Default Walls:': '移除默认墙体：',
        'Rotate Room:': '旋转房间：', 'Rotate Floor:': '旋转楼层：', 'Room notes:': '房间备注：',
        'Version / Author:': '版本／作者：', 'Quick Setup (optional)': '快速设置（可选）',
        'Templates': '模板', 'Quick setup': '快速设置', 'Blank canvas': '空白画布',
        'Open File': '打开文件', 'Reload last design': '重新加载上次设计', 'Close': '关闭',
        'Cancel': '取消', 'OK': '确定', 'Apply': '应用', 'Update': '更新', 'Reset': '重置',
        'Delete': '删除', 'Duplicate': '复制', 'Copy': '复制', 'Paste': '粘贴',
        'Search devices, mics, tables...': '搜索设备、麦克风、桌子…',
        'Video Devices': '视频设备', 'Peripherals': '外设', 'Displays': '显示器',
        'Furniture': '家具', 'Custom Items': '自定义组件', 'Cisco Cameras': 'Cisco 摄像机',
        'Cisco Microphones & Speakers': 'Cisco 麦克风与扬声器', 'Tables': '桌子',
        'Chairs / Doors / People': '椅子／门／人物', 'Walls / Objects': '墙体／物体',
        'Accessibility': '无障碍设施', 'Custom Item Library': '自定义组件库',
        'No saved Custom Items yet.': '尚无已保存的自定义组件。',
        'Drag and drop to room canvas': '拖放到房间画布', 'Tip:': '提示：',
        'Double click item on the room canvas.': '双击房间画布中的对象。',
        'Item Type:': '对象类型：', 'Certified Displays:': '认证显示器：',
        'Viewer Reach:': '观看范围：', 'Speaker Reach:': '扬声器覆盖：',
        'Item Label:': '对象标签：', 'Layer:': '图层：', 'Path Shape:': '路径形状：',
        'Path Editor': '路径编辑器', 'Windows:': '窗户：', 'Window Editor': '窗户编辑器',
        'Top Elevation:': '顶部标高：', 'Number of Chairs:': '椅子数量：',
        'Distance between Center of Chairs:': '椅子中心间距：', 'Item Rotation:': '对象旋转角：',
        'Font Size:': '字号：', 'Corner Radius:': '圆角半径：', 'Radius Front Half': '前半部半径',
        'Display Diagonal Inches:': '显示器对角线（英寸）：', 'Image Aspect Ratio:': '画面比例：',
        'Role:': '角色：', 'Mount Method:': '安装方式：', 'Color:': '颜色：',
        'VRC Line Type:': '线条类型：', 'Tilt:': '俯仰角：', 'Lean:': '侧倾角：',
        'Multiple Items selected:': '已选择多个对象：', 'Center X:': '中心 X：', 'Center Y:': '中心 Y：',
        'Group Name:': '组合名称：', 'Grid Width:': '网格宽度：', 'Grid Length:': '网格长度：',
        'Choose Wall:': '选择墙体：', 'Video Wall': '视频墙', 'Left Wall': '左墙',
        'Right Wall': '右墙', 'Back Wall': '后墙', 'Material:': '材质：', 'None': '无',
        'Default Door Location:': '默认门位置：', 'Acoustic Treatment:': '声学处理：',
        'Toggle camera coverage': '切换摄像机覆盖显示', 'Toggle microphone coverage': '切换麦克风覆盖显示',
        'Toggle display coverage': '切换显示器观看范围', 'Toggle speaker coverage': '切换扬声器覆盖显示',
        'Duplicate [Ctrl-D]': '复制 [Ctrl-D]', 'Delete [Backspace]': '删除 [Backspace]',
        'Toggle Select/Pan': '切换选择／平移', 'Reset Zoom to 100%': '重置缩放至 100%',
        'Zoom Out': '缩小', 'Zoom In': '放大', 'Wall Builder Mode': '墙体绘制模式',
        'Wall Standard (s)': '普通墙 (s)', 'Glass Wall (g)': '玻璃墙 (g)',
        'Wall with Windows (w)': '带窗墙 (w)', 'Select a wall:': '选择墙体：',
        'Next Wall Segment (esc)': '下一段墙 (esc)', 'Close Wall Builder (esc-esc)': '关闭墙体绘制 (esc-esc)',
        'Shareable Link': '分享链接', 'Shareable Hyperlink': '分享链接',
        'Copy Link': '复制链接', 'Download': '下载', 'Export': '导出', 'Import': '导入',
        'Save Room': '保存房间', 'Save File': '保存文件', 'Open': '打开',
        'Room Dimensions': '房间尺寸', 'Camera': '摄像机', 'Microphone': '麦克风',
        'Display': '显示器', 'Speaker': '扬声器', 'Table': '桌子', 'Chair': '椅子',
        'Save as Image': '保存为图片', 'Save as PNG': '保存为 PNG', 'Save as JSON': '保存为 JSON',
        'Measurements': '测量', 'Measure': '测量', 'Grid': '网格', 'Snap': '吸附',
        'Layer Name': '图层名称', 'Add Layer': '添加图层', 'Default': '默认',
        'Not available in Multi-Room Floor Plan mode': '多房间平面图模式下不可用',
        'Not available for irregular rooms. Select a rectangular room.': '不规则房间不可用，请选择矩形房间。'
        , 'Close sidebar': '收起侧栏', 'Toggle grid': '切换网格', 'Toggle Labels': '切换标签',
        'Wall Builder [Esc to exit]': '墙体绘制 [Esc 退出]', 'More...': '更多…',
        'Rotate Room Clockwise [ctrl- . ]': '顺时针旋转房间 [ctrl- . ]',
        'Rotate Room Clockwise [ctrl- , ]': '旋转房间 [ctrl- , ]'
    };
    Object.assign(dictionary, window.VRC_UI_ZH || {});
    const originals = new WeakMap();
    const attributes = new WeakMap();
    const picker = document.getElementById('vrcLanguage');
    let language = navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
    try { language = localStorage.getItem('vrcLanguage') || language; } catch {}
    if (!['en', 'zh-CN'].includes(language)) language = 'en';
    const excluded = 'script, style, textarea, [contenteditable], #itemId, #itemType, #itemGroup';
    function translated(value) {
        const key = value.trim();
        if (language === 'zh-CN') {
            const framing = /^(1|2) person zoom: (.+) to camera$/.exec(key);
            if (framing) return `${framing[1]} 人构图：距摄像机 ${framing[2]}`;
        }
        return language === 'zh-CN' && dictionary[key] ? value.replace(key, dictionary[key]) : value;
    }
    window.VRC.uiText = translated;
    function update() {
        observer.disconnect();
        document.documentElement.lang = language;
        for (const option of document.querySelectorAll('option')) {
            if (!option.hasAttribute('value')) option.value = option.textContent;
        }
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.parentElement?.closest(excluded)) continue;
            const old = originals.get(node);
            const original = old && old.rendered === node.nodeValue ? old.original : node.nodeValue;
            const rendered = translated(original);
            if (node.nodeValue !== rendered) node.nodeValue = rendered;
            originals.set(node, { original, rendered });
        }
        for (const element of document.querySelectorAll('[title], [placeholder], [aria-label]')) {
            if (element.closest(excluded)) continue;
            const records = attributes.get(element) || {};
            for (const name of ['title', 'placeholder', 'aria-label']) {
                if (!element.hasAttribute(name)) continue;
                const value = element.getAttribute(name);
                const old = records[name];
                const original = old && old.rendered === value ? old.original : value;
                const rendered = translated(original);
                if (rendered !== value) element.setAttribute(name, rendered);
                records[name] = { original, rendered };
            }
            attributes.set(element, records);
        }
        for (const input of document.querySelectorAll('input[type=button], input[type=submit]')) {
            const old = originals.get(input);
            const original = old && old.rendered === input.value ? old.original : input.value;
            const rendered = translated(original);
            input.value = rendered;
            originals.set(input, { original, rendered });
        }
        if (typeof cameraCoverage !== 'undefined') cameraCoverage.find('Text').forEach(node => {
            const old = originals.get(node);
            const original = old && old.rendered === node.text() ? old.original : node.text();
            const rendered = translated(original);
            if (rendered !== node.text()) node.text(rendered);
            originals.set(node, { original, rendered });
        });
        observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
    }
    const observer = new MutationObserver(update);
    picker.value = language;
    picker.addEventListener('change', () => {
        language = picker.value;
        try { localStorage.setItem('vrcLanguage', language); } catch {}
        update();
    });
    update();
})();
