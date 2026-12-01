const login = document.getElementById('login');
const session = document.getElementById('session');
const status = document.getElementById('status');
function show(authenticated) {
    login.hidden = authenticated;
    session.hidden = !authenticated;
    status.textContent = '';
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
document.getElementById('logout').addEventListener('click', async () => {
    try {
        const response = await fetch('/api/admin/logout', { method: 'POST' });
        if (!response.ok) throw new Error('Unable to sign out.');
        show(false);
    } catch (error) { status.textContent = error.message; }
});
