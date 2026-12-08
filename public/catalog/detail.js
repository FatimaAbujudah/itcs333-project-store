// catalog/detail.js — Single product page (module m2_catalog)
// Uses apiFetch() and escapeHtml() from /app.js.
//   GET /api/catalog/products/{id}   -> the product, or 404 { "error": "NOT_FOUND" }
//   GET /api/catalog/categories      -> to show the category name instead of its id

'use strict';

const CATALOG_API = '/api/catalog';

fetchAndRenderProduct();

/**
 * Reads ?id= from the URL, fetches that product and shows its details.
 */
async function fetchAndRenderProduct() {
  const container = document.getElementById('product-details');
  const id = new URLSearchParams(window.location.search).get('id');

  // The id must be a positive whole number.
  if (!id || !/^\d+$/.test(id)) {
    container.innerHTML = '<p>No product selected.</p>';
    return;
  }

  const response = await apiFetch(CATALOG_API + '/products/' + id);
  if (!response) {
    container.innerHTML = '<p>Product details are not available right now.</p>';
    return;
  }
  if (response.status === 404) {
    container.innerHTML = '<p>Product not found.</p>';
    return;
  }
  if (response.status !== 200) {
    container.innerHTML = '<p>Error loading product.</p>';
    return;
  }

  const product = await response.json();   // the contract returns the product object directly
  const categoryName = await fetchCategoryName(product.category_id);

  const stockText = product.stock > 0
    ? product.stock + ' available'
    : '<span class="out">Out of stock</span>';

  container.innerHTML = `
    <div class="card">
      <h2>${escapeHtml(product.name)}</h2>
      <p><strong>Category:</strong> ${escapeHtml(categoryName)}</p>
      <p><strong>Price:</strong> $${parseFloat(product.price).toFixed(2)}</p>
      <p><strong>Stock:</strong> ${stockText}</p>
    </div>
  `;
}

/**
 * Returns the category name for an id, or a fallback text if it cannot be loaded.
 */
async function fetchCategoryName(categoryId) {
  const response = await apiFetch(CATALOG_API + '/categories');
  if (!response || response.status !== 200) return 'Category #' + categoryId;

  const result = await response.json();
  if (!result.data) return 'Category #' + categoryId;

  const match = result.data.find((category) => category.id === categoryId);
  return match ? match.name : 'Category #' + categoryId;
}
