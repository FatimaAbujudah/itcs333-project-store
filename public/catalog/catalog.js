// catalog/catalog.js — Product list page (module m2_catalog)
// Uses apiFetch() and escapeHtml() from /app.js.
//   GET /api/catalog/categories                      -> fills the category dropdown
//   GET /api/catalog/products?category_id=N&q=text   -> shows the product cards

'use strict';

const CATALOG_API = '/api/catalog';

const categorySelect = document.getElementById('category');
const searchInput = document.getElementById('search');

// Reload the list whenever the user changes the category or types in the search box.
categorySelect.addEventListener('change', fetchAndDisplayProducts);
searchInput.addEventListener('keyup', fetchAndDisplayProducts);

// Initial load
fetchCategories();
fetchAndDisplayProducts();

/**
 * Loads the categories into the dropdown.
 */
async function fetchCategories() {
  const response = await apiFetch(CATALOG_API + '/categories');
  if (!response || response.status !== 200) return;   // banner already shown by apiFetch on 503

  const result = await response.json();
  if (!result.data) return;

  result.data.forEach((category) => {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = category.name;
    categorySelect.appendChild(option);
  });
}

/**
 * Builds the URL from the filters, fetches the products and renders them as cards.
 */
async function fetchAndDisplayProducts() {
  const container = document.getElementById('catalog-list');

  // Build the URL, e.g. /api/catalog/products?category_id=2&q=usb
  const categoryId = categorySelect.value;
  const searchTerm = searchInput.value.trim();
  let url = CATALOG_API + '/products?';
  if (categoryId !== '') {
    url += 'category_id=' + encodeURIComponent(categoryId) + '&';
  }
  if (searchTerm !== '') {
    url += 'q=' + encodeURIComponent(searchTerm);
  }

  const response = await apiFetch(url);
  if (!response) {
    // 503 or network error: apiFetch already shows the banner.
    container.innerHTML = '<p>Products are not available right now.</p>';
    return;
  }
  if (response.status !== 200) {
    container.innerHTML = '<p>Error loading products.</p>';
    return;
  }

  const result = await response.json();
  const products = result.data;

  if (!products || products.length === 0) {
    container.innerHTML = '<p>No products found.</p>';
    return;
  }

  container.innerHTML = '';
  products.forEach((product) => {
    const card = document.createElement('div');
    card.className = 'card';
    const stockText = product.stock > 0
      ? 'In stock: ' + product.stock
      : '<span class="out">Out of stock</span>';
    card.innerHTML = `
      <h3>${escapeHtml(product.name)}</h3>
      <p>Price: <strong>$${parseFloat(product.price).toFixed(2)}</strong></p>
      <p>${stockText}</p>
      <a href="/catalog/detail.html?id=${product.id}">View details</a>
    `;
    container.appendChild(card);
  });
}
