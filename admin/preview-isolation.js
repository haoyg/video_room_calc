(() => {
    function memoryStorage() {
        const values = new Map();
        return { getItem: key => values.get(String(key)) ?? null, setItem: (key, value) => values.set(String(key), String(value)), removeItem: key => values.delete(String(key)), clear: () => values.clear(), key: index => [...values.keys()][index] ?? null, get length() { return values.size; } };
    }
    Object.defineProperty(window, 'localStorage', { value: memoryStorage() });
    Object.defineProperty(window, 'sessionStorage', { value: memoryStorage() });
    const previewUrl = location.href;
    const replaceState = history.replaceState.bind(history);
    const pushState = history.pushState.bind(history);
    history.replaceState = (state, title) => replaceState(state, title, previewUrl);
    history.pushState = (state, title) => pushState(state, title, previewUrl);
    const prefix = 'vrd-preview-' + crypto.randomUUID() + '-';
    const databases = new Set();
    const connections = new Set();
    const originalOpen = indexedDB.open.bind(indexedDB);
    indexedDB.open = (name, version) => {
        const isolatedName = prefix + name;
        databases.add(isolatedName);
        const request = version === undefined ? originalOpen(isolatedName) : originalOpen(isolatedName, version);
        request.addEventListener('success', () => connections.add(request.result));
        return request;
    };
    addEventListener('pagehide', () => { for (const connection of connections) connection.close(); for (const name of databases) indexedDB.deleteDatabase(name); });
})();
