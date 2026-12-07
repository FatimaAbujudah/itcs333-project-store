'use strict';

const productsById = {};   // id -> {name, price}; filled from the catalog when it is available

function setStatus(msg) {
  document.getElementById('status').textContent = msg || '';
}

function money(n) {
  return '$' + Number(n).toFixed(2);
}

async function loadProductsForNames() {
  const res = await apiFetch('/api/catalog/products');
  const select = document.getElementById('product-select');
  if (!res || !res.ok) {
    select.innerHTML = '<option value="">Catalog unavailable</option>';
    return;
  }
  const body = await res.json();
  const list = Array.isArray(body.data) ? body.data : [];
  list.forEach((p) => { productsById[p.id] = p; });
  select.innerHTML = list.map((p) =>
    `<option value="${Number(p.id)}">${escapeHtml(p.name)} (${money(p.price)})</option>`
  ).join('');
}

async function loadCart() {
  const box = document.getElementById('cart');
  const notice = document.getElementById('auth-notice');
  const res = await apiFetch('/api/cart');
  if (!res) { box.innerHTML = ''; return; }          // 503 / network: banner already shown
  if (res.status === 401) {
    notice.hidden = false;
    box.innerHTML = '';
    return;
  }
  notice.hidden = true;
  hideBanner();
  const body = await res.json();
  const lines = Array.isArray(body.data) ? body.data : [];

  if (lines.length === 0) {
    box.innerHTML = '<p>Your cart is empty. Add a product below.</p>';
    return;
  }

  const rows = lines.map((l) => {
    const name = productsById[l.product_id]
      ? escapeHtml(productsById[l.product_id].name)
      : 'Product #' + Number(l.product_id);
    return `<tr data-id="${Number(l.id)}">
      <td>${name}</td>
      <td class="num">${money(l.unit_price)}</td>
      <td><input type="number" min="1" value="${Number(l.qty)}" aria-label="Quantity for ${name}"></td>
      <td class="num">${money(l.subtotal)}</td>
      <td>
        <button type="button" class="secondary" data-action="update">Update</button>
        <button type="button" class="danger" data-action="remove">Remove</button>
      </td>
    </tr>`;
  }).join('');

  box.innerHTML = `<table>
    <thead><tr><th>Product</th><th class="num">Price</th><th>Qty</th><th class="num">Subtotal</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="total">Total: ${money(body.total)}</div>`;
}

async function addToCart() {
  const productId = Number(document.getElementById('product-select').value);
  const qty = Number(document.getElementById('add-qty').value);
  if (!productId) { setStatus('Choose a product first.'); return; }
  if (!Number.isInteger(qty) || qty < 1) { setStatus('Quantity must be 1 or more.'); return; }

  const res = await apiFetch('/api/cart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ product_id: productId, qty })
  });
  if (!res) return;
  if (res.status === 401) { setStatus('Log in to add items to your cart.'); return; }
  if (res.status === 404) { setStatus('That product no longer exists.'); return; }
  if (res.status === 422) { setStatus('Quantity must be 1 or more.'); return; }
  setStatus('Added to cart.');
  loadCart();
}

async function updateLine(id, qty) {
  if (!Number.isInteger(qty) || qty < 1) { setStatus('Quantity must be 1 or more.'); return; }
  const res = await apiFetch('/api/cart/' + id, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ qty })
  });
  if (!res) return;
  if (res.status === 404) { setStatus('That item is no longer in your cart.'); }
  else if (res.status === 422) { setStatus('Quantity must be 1 or more.'); }
  else { setStatus('Quantity updated.'); }
  loadCart();
}

async function removeLine(id) {
  const res = await apiFetch('/api/cart/' + id, { method: 'DELETE' });
  if (!res) return;
  setStatus(res.ok ? 'Item removed.' : 'That item is no longer in your cart.');
  loadCart();
}

document.getElementById('add-btn').addEventListener('click', addToCart);

// One listener for all Update / Remove buttons inside the cart table.
document.getElementById('cart').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const row = btn.closest('tr');
  const id = Number(row.dataset.id);
  if (btn.dataset.action === 'update') {
    updateLine(id, Number(row.querySelector('input').value));
  } else {
    removeLine(id);
  }
});

(async function init() {
  await loadProductsForNames();   // product names; cart still works if the catalog is down
  await loadCart();
})();