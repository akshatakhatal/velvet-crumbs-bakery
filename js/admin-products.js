document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('adminProductsList');
  const form = document.getElementById('adminProductForm');
  const categoryForm = document.getElementById('adminCategoryForm');
  if (!list || !form || !categoryForm) return;
  let editingId = null;
  let categories = [];

  function loadCategories() {
    return window.bakeryApi.request('/api/admin/categories').then((items) => {
      categories = items;
      form.elements.category.innerHTML = items.map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join('');
      const categoryList = document.getElementById('adminCategoriesList');
      if (categoryList) categoryList.innerHTML = items.map(category => `<article class="admin-category-row"><span>${escapeHtml(category.name)}</span><span class="pill pill-success">${category.enabled ? 'Visible' : 'Hidden'}</span></article>`).join('');
    });
  }

  function render() {
    const query = document.getElementById('productSearch').value.trim().toLower();
    window.bakeryApi.request('/api/admin/products').then((products) => {
      window.__ADMIN_PRODUCTS__ = products;
      const filtered = products.filter(product => `${product.name} ${product.category}`.toLowerCase().includes(query));
      list.innerHTML = filtered.length ? filtered.map(product => `
        <article class="admin-product-row">
          <img src="${escapeHtml(product.images?.[0] || '')}" alt="" loading="lazy" />
          <div class="admin-product-info"><strong>${escapeHtml(product.name)}</strong><span>${escapeHtml(product.category)} · ${formatCurrency(product.price)}</span></div>
          <div><span class="pill">${product.stock} in stock</span><span class="pill ${product.availability ? 'pill-success' : 'pill-muted'}">${product.availability ? 'Available' : 'Unavailable'}</span></div>
          <div class="admin-row-actions">
            <button type="button" class="btn btn-small btn-secondary" data-product-edit="${escapeHtml(product.id)}">Edit</button>
            <button type="button" class="btn btn-small btn-secondary" data-product-delete="${escapeHtml(product.id)}">Delete</button>
          </div>
        </article>
      `).join('') : '<p class="text-muted">No products match your search.</p>';
    }).catch(error => showToast(error.message, 'error'));
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const payload = {
      name: String(values.get('name')).trim(),
      categoryId: String(values.get('category')),
      price: Number(values.get('price')),
      stock: Number(values.get('stock')),
      availability: form.elements.availability.checked,
      description: String(values.get('description')).trim(),
      images: [String(values.get('image')).trim()],
      featured: false,
      bestSeller: false,
      homeBestseller: false,
      ingredients: [],
      allergens: [],
      sizes: ['Classic'],
      type: 'Egg'
    };
    const wasEditing = Boolean(editingId);
    const path = editingId ? `/api/admin/products/${encodeURIComponent(editingId)}` : '/api/admin/products';
    window.bakeryApi.request(path, { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(payload) })
      .then(() => {
        editingId = null;
        form.reset();
        form.elements.availability.checked = true;
        document.getElementById('productFormHeading').textContent = 'Add a product';
        render();
        showToast(wasEditing ? 'Product updated.' : 'Product added.');
      })
      .catch(error => showToast(error.message, 'error'));
  });

  list.addEventListener('click', (event) => {
    const edit = event.target.closest('[data-product-edit]');
    const remove = event.target.closest('[data-product-delete]');
    if (edit) {
      const product = (window.__ADMIN_PRODUCTS__ || []).find(item => item.id === edit.dataset.productEdit);
      if (!product) return;
      editingId = product.id;
      form.elements.name.value = product.name;
      form.elements.price.value = product.price;
      form.elements.stock.value = product.stock;
      form.elements.image.value = product.images?.[0] || '';
      form.elements.description.value = product.description || '';
      form.elements.availability.checked = Boolean(product.availability);
      const category = categories.find(item => item.name === product.category);
      if (category) form.elements.category.value = category.id;
      document.getElementById('productFormHeading').textContent = `Edit ${product.name}`;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (remove) {
      const product = (window.__ADMIN_PRODUCTS__ || []).find(item => item.id === remove.dataset.productDelete);
      if (!product || !window.confirm(`Delete "${product.name}"?`)) return;
      window.bakeryApi.request(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: 'DELETE' })
        .then(() => { render(); showToast('Product removed.'); })
        .catch(error => showToast(error.message, 'error'));
    }
  });

  categoryForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = new FormData(categoryForm);
    window.bakeryApi.request('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: String(values.get('name')).trim(), image: String(values.get('image')).trim() })
    }).then(() => { categoryForm.reset(); loadCategories(); showToast('Category added.'); })
      .catch(error => showToast(error.message, 'error'));
  });

  document.getElementById('cancelProductEdit')?.addEventListener('click', () => {
    editingId = null;
    form.reset();
  });
  document.getElementById('productSearch')?.addEventListener('input', render);
  loadCategories().then(render);
});
