'use strict';

const PRODUCT_NAMES = {};

/* ---------- helpers ---------- */
function money(n) { return '$' + Number(n).toFixed(2); }

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function productName(id) {
  return PRODUCT_NAMES[id] || ('Product #' + id);
}

/* ---------- fetch wrappers ---------- */
async function apiFetch(url, options = {}) {
  try {
    return await fetch(url, { credentials: 'same-origin', ...options });
  } catch (err) {
    console.error('Network error:', err);
    return null;
  }
}

async function api(method, url, body) {
  const opts = { method };
  if (body !== undefined) {
    opts.headers = { 'Content-Type': 'application/json' };
    opts.body = JSON.stringify(body);
  }
  const res = await apiFetch(url, opts);
  if (!res) return null;
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  return { status: res.status, data: data };
}

/* ---------- shared rendering ---------- */
async function loadProductNames() {
  const r = await api('GET', '/api/catalog/products');
  if (r && r.status === 200 && r.data && Array.isArray(r.data.data)) {
    r.data.data.forEach((p) => { PRODUCT_NAMES[p.id] = p.name; });
  }
}

function itemsTable(items) {
  const rows = items.map((it) =>
    '<tr><td>' + escapeHtml(productName(it.product_id)) + '</td><td>' + it.qty +
    '</td><td>' + money(it.unit_price) + '</td><td>' + money(it.qty * it.unit_price) +
    '</td></tr>'
  ).join('');
  return '<table><tr><th>Product</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr>' +
         rows + '</table>';
}

/* ---------- login bar ---------- */
async function renderLoginBar() {
  const bar = document.getElementById('login-bar');
  if (!bar) return;
  const r = await api('GET', '/api/auth/me');
  if (r && r.status === 200) {
    const name = (r.data && (r.data.username || (r.data.data && r.data.data.username))) || 'user';
    bar.innerHTML = 'Logged in as <strong>' + escapeHtml(name) + '</strong> ' +
      '<button id="logout-btn">Log out</button>';
    document.getElementById('logout-btn').onclick = async () => {
      await api('POST', '/api/auth/logout');
      await renderLoginBar();
      if (typeof pageInit === 'function') pageInit();
    };
  } else {
    bar.innerHTML =
      'Not logged in. <input id="lg-user" placeholder="username"> ' +
      '<input id="lg-pass" type="password" placeholder="password"> ' +
      '<button id="login-btn">Log in</button> <span id="lg-msg"></span>';
    document.getElementById('login-btn').onclick = doLogin;
  }
}

async function doLogin() {
  const username = document.getElementById('lg-user').value.trim();
  const password = document.getElementById('lg-pass').value;
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username, password: password })
  });
  if (res && res.status === 200) {
    await renderLoginBar();
    if (typeof pageInit === 'function') pageInit();
  } else {
    document.getElementById('lg-msg').textContent = 'Wrong username or password.';
  }
}

/* ---------- boot ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  await renderLoginBar();
  await loadProductNames();
  if (typeof pageInit === 'function') pageInit();
});