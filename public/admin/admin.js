// public/admin/admin.js — Matches contracts/admin.md
let cachedProducts = [];

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('product-form').addEventListener('submit', handleProductSubmit);
  document.getElementById('cancel-edit-btn').addEventListener('click', resetForm);
  document.getElementById('search-input').addEventListener('input', renderFilteredProducts);
  document.getElementById('refresh-products-btn').addEventListener('click', loadProducts);
  document.getElementById('refresh-report-btn').addEventListener('click', loadSalesReport);

  loadProducts();
  loadSalesReport();
});

function showBanner(message, type = 'success') {
  const banner = document.getElementById('status-banner');
  banner.textContent = message;
  banner.className = `banner ${type}`;
}

async function requestJson(path, options = {}) {
  // Use shared apiFetch() from public/app.js when available
  if (typeof window.apiFetch === 'function') {
    return await window.apiFetch(path, options);
  }

  const response = await fetch(path, options);
  let data = null;
  try {
    data = await response.json();
  } catch (_) {
    data = null;
  }

  if (response.status === 403) {
    throw new Error('FORBIDDEN (403): Admin access required (is_admin=1).');
  }
  if (response.status === 404) {
    throw new Error('NOT_FOUND (404): Product not found.');
  }
  if (response.status === 422) {
    const fieldsMsg = data && data.fields
      ? Object.entries(data.fields).map(([k, v]) => `${k}: ${v}`).join(', ')
      : 'Invalid input';
    throw new Error(`VALIDATION (422): ${fieldsMsg}`);
  }
  if (response.status === 503) {
    throw new Error('MODULE_UNAVAILABLE (503): Service temporarily unavailable.');
  }
  if (!response.ok) {
    throw new Error((data && data.error) || `Request failed (${response.status})`);
  }
  return data;
}

function validateInput(category_id, name, price, stock) {
  if (!Number.isInteger(category_id) || category_id < 1) return 'category_id must be a positive integer.';
  if (!name) return 'name is required.';
  if (Number.isNaN(price) || price < 0) return 'price must be a non-negative number.';
  if (!Number.isInteger(stock) || stock < 0) return 'stock must be a non-negative integer.';
  return null;
}

// Create (POST /api/admin/products) or Update (PUT /api/admin/products/{id})
async function handleProductSubmit(e) {
  e.preventDefault();

  const id = document.getElementById('product-id').value.trim();
  const category_id = parseInt(document.getElementById('category-id').value, 10);
  const name = document.getElementById('name').value.trim();
  const price = parseFloat(document.getElementById('price').value);
  const stock = parseInt(document.getElementById('stock').value, 10);

  const err = validateInput(category_id, name, price, stock);
  if (err) {
    showBanner(err, 'error');
    return;
  }

  const payload = { category_id, name, price, stock };
  const isUpdate = Boolean(id);
  const url = isUpdate
    ? `/api/admin/products/${encodeURIComponent(id)}`
    : '/api/admin/products';
  const method = isUpdate ? 'PUT' : 'POST';

  try {
    const saved = await requestJson(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    showBanner(
      isUpdate ? `Updated product #${saved.id ?? id}.` : `Created product #${saved.id ?? ''}.`,
      'success'
    );
    resetForm();
    await loadProducts();
  } catch (error) {
    showBanner(error.message, 'error');
  }
}

function startEditProduct(product) {
  document.getElementById('form-title').textContent = `Update Product #${product.id}`;
  document.getElementById('product-id').value = product.id;
  document.getElementById('category-id').value = product.category_id ?? 1;
  document.getElementById('name').value = product.name ?? '';
  document.getElementById('price').value = product.price ?? 0;
  document.getElementById('stock').value = product.stock ?? 0;
  document.getElementById('cancel-edit-btn').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetForm() {
  document.getElementById('form-title').textContent = 'Create Product';
  document.getElementById('product-form').reset();
  document.getElementById('category-id').value = 1;
  document.getElementById('product-id').value = '';
  document.getElementById('cancel-edit-btn').style.display = 'none';
}

// Delete (DELETE /api/admin/products/{id})
async function deleteProduct(id) {
  if (!confirm(`Delete product #${id}?`)) return;

  try {
    await requestJson(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    showBanner(`Deleted product #${id}.`, 'success');
    await loadProducts();
  } catch (error) {
    showBanner(error.message, 'error');
  }
}

// Load products from catalog contract endpoint (read-only)
async function loadProducts() {
  const tbody = document.getElementById('products-tbody');
  try {
    let res;
    try {
      res = await requestJson('/api/catalog/products');
    } catch (_) {
      res = await requestJson('/api/products');
    }
    cachedProducts = Array.isArray(res) ? res : (res.data || res.products || []);
    renderFilteredProducts();
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6">${escapeHtml(error.message)}</td></tr>`;
  }
}

function renderFilteredProducts() {
  const tbody = document.getElementById('products-tbody');
  const q = document.getElementById('search-input').value.trim().toLowerCase();
  const list = q
    ? cachedProducts.filter(p => String(p.name || '').toLowerCase().includes(q))
    : cachedProducts;

  tbody.innerHTML = '';
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6">No products found.</td></tr>';
    return;
  }

  list.forEach((p) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.id}</td>
      <td>${p.category_id ?? ''}</td>
      <td>${escapeHtml(String(p.name ?? ''))}</td>
      <td>${Number(p.price ?? 0).toFixed(2)}</td>
      <td>${p.stock ?? 0}</td>
      <td></td>
    `;

    const actionsTd = tr.lastElementChild;
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => startEditProduct(p));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => deleteProduct(p.id));

    actionsTd.appendChild(editBtn);
    actionsTd.appendChild(delBtn);
    tbody.appendChild(tr);
  });
}

// Sales Report (GET /api/admin/reports/sales)
async function loadSalesReport() {
  const tbody = document.getElementById('sales-tbody');
  const revenueEl = document.getElementById('total-revenue');

  try {
    const res = await requestJson('/api/admin/reports/sales');
    const rows = Array.isArray(res.data) ? res.data : [];
    const revenue = Number(res.revenue ?? 0);

    revenueEl.textContent = revenue.toFixed(2);
    tbody.innerHTML = '';

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4">No sales recorded yet.</td></tr>';
      return;
    }

    rows.forEach((row) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${row.order_id}</td>
        <td>${row.user_id}</td>
        <td>${Number(row.total ?? 0).toFixed(2)}</td>
        <td>${escapeHtml(String(row.created_at ?? ''))}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (error) {
    revenueEl.textContent = '0.00';
    tbody.innerHTML = `<tr><td colspan="4">${escapeHtml(error.message)}</td></tr>`;
  }
}

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}