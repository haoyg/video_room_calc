(() => {
    const translations = {
        'Display diagonal (inches)': '显示器对角线（英寸）',
        'Display diagonal must be positive inches, up to 1000.': '显示器对角线须为正数，单位为英寸，最大 1000。',
        'Device type': '设备类型', 'Camera': '摄像机', 'Video endpoint': '视频终端', 'Microphone': '麦克风', 'Speaker': '扬声器', 'Display': '显示器',
        'Integrated camera': '带摄像机',
        'Device draft': '设备草稿',
        'Device draft saved. It has not been published.': '设备草稿已保存，尚未发布。',
        'Invalid device type.': '设备类型无效。',
        'Device type cannot change after creation. Create a new device instead.': '创建设备后不能更改类型，请另建一台设备。',
        'This device has no camera coverage preview.': '此设备不提供摄像机覆盖预览。',
        'Telephoto horizontal FOV (degrees)': '远摄水平视场角（度）',
        'Single person framing distance (meters)': '单人构图距离（米）',
        'Two person framing distance (meters)': '双人构图距离（米）',
        'These fields may be left empty in drafts, but must be verified and completed before publishing. No values are inferred.': '草稿可暂不填写这些字段，但发布前必须核验并补齐。系统不会自动推算数值。',
        'Complete telephoto horizontal FOV and both framing distances before publishing.': '发布前请补齐远摄水平视场角及单人、双人构图距离。',
        'Framing parameters must be positive numbers. Telephoto FOV must be below 180 degrees; distances must be below 1000 meters.': '构图参数必须为正数。远摄角度须小于 180 度，距离须小于 1000 米。',
        'Archived cameras cannot be published.': '已归档的摄像机不能发布。',
        'Publish selected devices locally': '将选中的设备发布为本地资源版本',
        'Each release contains only the selected devices. Include every device required in this resource version.': '每个版本仅包含勾选的设备，请勾选此资源版本需要的全部设备。',
        'Selected camera changed. Refresh and select it again.': '已选摄像机已更新，请刷新并重新选择。',
        'Cancel draft editing': '取消编辑草稿',
        'Camera is being updated. Try again.': '摄像机正在更新，请稍后重试。',
        'Camera changed. Reload the draft before saving.': '设备草稿已被更新，请重新加载后再保存。',
        'Resource version contents': '资源版本内容',
        'Preview reads the saved snapshot, not the current drafts.': '预览读取此版本保存的快照，不读取当前草稿。',
        'Release not found.': '未找到资源版本。',
        'Local resource releases': '本地资源版本',
        'Creates a private resource snapshot. This does not deploy the website or change its editor catalogue.': '创建私有资源快照，不会部署网站，也不会更改编辑器设备目录。',
        'Publish listed cameras locally': '将列表中的摄像机发布为本地资源版本',
        'Current release token is required.': '缺少当前资源版本标识。',
        'Another release operation is in progress.': '另一个资源版本操作正在进行。',
        'Release changed. Refresh before trying again.': '资源版本已变化，请刷新后重试。',
        'Select between 1 and 100 unique cameras.': '请选择 1 至 100 个不重复的摄像机。',
        'Invalid release.': '资源版本无效。',
        'Incompatible release format.': '资源版本格式不兼容。',
        'Release integrity check failed.': '资源版本完整性检查失败。',
        'Resource administration | Video Room Designer': '资源管理 | Video Room Designer',
        'Resource administration': '资源管理',
        'Administrator password': '管理员密码',
        'Sign in': '登录',
        'Sign out': '退出登录',
        'Camera drafts': '摄像机草稿',
        'Drafts are private. Saving does not publish a camera or change the editor catalogue.': '草稿仅管理员可见。保存不会发布摄像机，也不会更改编辑器设备目录。',
        'Brand': '品牌',
        'Model': '型号',
        'Fixed picture mode': '固定画面模式',
        'Mode as stated in the specification': '填写规格书中注明的模式',
        'Width (mm)': '宽度（毫米）',
        'Depth (mm)': '深度（毫米）',
        'Height (mm)': '高度（毫米）',
        'Verified horizontal FOV (degrees)': '已核验的水平视场角（度）',
        'Use a verified horizontal angle for a fixed picture mode. Do not enter diagonal FOV or PTZ movement range.': '请填写固定画面模式下已核验的水平角度。不要填写对角视场角或云台转动范围。',
        'Specification source URL': '规格来源链接',
        'Top view image, PNG or JPEG, up to 2 MB': '俯视图，PNG 或 JPEG，最大 2 MB',
        'Menu thumbnail, PNG or JPEG, up to 2 MB': '菜单缩略图，PNG 或 JPEG，最大 2 MB',
        'Top view preview': '俯视图预览',
        'Menu thumbnail preview': '菜单缩略图预览',
        'Saved device preview': '已保存的设备预览',
        'Saved top view': '已保存的俯视图',
        'Saved menu thumbnail': '已保存的菜单缩略图',
        'Top view': '俯视图',
        'Menu thumbnail': '菜单缩略图',
        'Save device draft': '保存设备草稿',
        'Preview saved draft': '预览已保存草稿',
        'Coverage preview is pending confirmation of the parameters required by the existing editor. No coverage result is calculated here.': '覆盖预览需先确认现有编辑器所需的参数。此处不计算覆盖结果。',
        'Open existing editor': '打开原编辑器',
        'Checking session…': '正在检查登录状态…',
        'Saving draft…': '正在保存草稿…',
        'Camera draft saved. It has not been published.': '摄像机草稿已保存，尚未发布。',
        'Unable to connect to the administration server.': '无法连接管理服务。',
        'Unable to sign out.': '无法退出登录。',
        'Choose a PNG or JPEG image up to 2 MB.': '请选择不超过 2 MB 的 PNG 或 JPEG 图片。',
        'Unable to read image.': '无法读取图片。',
        'Invalid password.': '密码错误。',
        'Sign in required.': '请先登录。',
        'Too many attempts. Try again in 10 minutes.': '尝试次数过多，请在 10 分钟后重试。',
        'Request origin is not allowed.': '不允许此请求来源。',
        'JSON required.': '请求必须使用 JSON 格式。',
        'Invalid JSON.': 'JSON 格式无效。',
        'Upload too large.': '上传内容过大。',
        'Request too large.': '请求内容过大。',
        'Camera not found.': '未找到设备。',
        'Unable to process request.': '无法处理请求。',
        'Not found.': '未找到资源。',
        'Method not allowed.': '不允许此请求方法。',
        'Brand, model, fixed picture mode and specification source are required.': '请填写品牌、型号、固定画面模式及规格来源。',
        'Provide an HTTP or HTTPS specification source.': '请提供 HTTP 或 HTTPS 规格来源链接。',
        'Dimensions must be positive millimeters, up to 10000.': '尺寸必须为正数，单位为毫米，最大 10000。',
        'Provide a verified horizontal FOV between 0 and 180 degrees.': '请提供大于 0 度且小于 180 度的已核验水平视场角。',
        'Both images must be PNG or JPEG.': '两张图片都必须为 PNG 或 JPEG 格式。',
        'Each image must be a PNG or JPEG file, up to 2 MB.': '每张图片必须为 PNG 或 JPEG 文件，最大 2 MB。',
        'Failed to fetch': '网络请求失败，请检查管理服务连接。'
    };
    const originals = new WeakMap();
    const selector = document.getElementById('language');
    let language = navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
    try { language = localStorage.getItem('vrdAdminLanguage') || language; } catch {}
    if (!['zh-CN', 'en'].includes(language)) language = 'en';
    const reverseTranslations = new Map(Object.entries(translations).map(([en, zh]) => [zh, en]));
    function translate(value) {
        const trimmed = value.trim();
        const english = reverseTranslations.get(trimmed) || trimmed;
        const translated = language === 'zh-CN' ? translations[english] || trimmed : english;
        return value.replace(trimmed, translated);
    }
    function apply() {
        observer.disconnect();
        document.documentElement.lang = language;
        document.title = language === 'zh-CN' ? translations['Resource administration | Video Room Designer'] : 'Resource administration | Video Room Designer';
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (['SCRIPT', 'STYLE'].includes(node.parentElement?.tagName) || node.parentElement?.closest('#language')) continue;
            if (node.parentElement?.closest('#saved-title, #saved-specifications, #saved-source, #cameras, [data-user-content]')) continue;
            const record = originals.get(node);
            const original = record && node.nodeValue === record.rendered ? record.original : node.nodeValue;
            const rendered = translate(original);
            node.nodeValue = rendered;
            originals.set(node, { original, rendered });
        }
        for (const element of document.querySelectorAll('[placeholder], [alt], [aria-label]')) {
            for (const attribute of ['placeholder', 'alt', 'aria-label']) {
                if (!element.hasAttribute(attribute)) continue;
                const key = 'data-en-' + attribute;
                if (!element.hasAttribute(key)) element.setAttribute(key, element.getAttribute(attribute));
                const original = element.getAttribute(key);
                element.setAttribute(attribute, translate(original));
            }
        }
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    }
    const observer = new MutationObserver(apply);
    window.VRDAdminText = (en, zh) => {
        translations[en] = zh;
        reverseTranslations.set(zh, en);
        return language === 'zh-CN' ? zh : en;
    };
    selector.value = language;
    selector.addEventListener('change', () => {
        language = selector.value;
        try { localStorage.setItem('vrdAdminLanguage', language); } catch {}
        apply();
        window.dispatchEvent(new Event('vrd:adminlanguagechange'));
    });
    apply();
})();
