document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('adminInventoryList');
  const search = document.getElementById('inventorySearch');
  const filter = document.getElementById('inventoryFilter');
  const stats = document.getElementById('inventoryStats');
  if (!list || !search || !filter || !stats) return;

  function render() {
    window.bakeryApi.request('/api/admin/products').then((products) => {
      const query = search.value.trim().toLowerCase();
      const totalUnits = products.reduce((sum, product) => sum + Number(product.stock || 0), 0);
      stats.innerHTML = [
        ['Products tracked', products.length],
        ['Units on hand', totalUnits],
        ['Low stock', products.filter(product => product.stock > 0 && product.stock <= 10).length],
        ['Out of stock', products.filter(product => product.stock <= 0).length]
      ].map(([label, value]) => `<div class="stat-card card"><span class="label">${label}</span><strong>${value}</strong></div>`).join('');
      const visible = products.filter(product => {
        const stock = Number(product.stock || 0);
        const matches = `${product.name} ${product.category}`.toLowerCase().includes(query);
        const filterMatch = !filter.value ||
          (filter.value === 'low' && stock > 0 && stock <= 10) ||
          (filter.value === 'out' && stock <= 0) ||
          (filter.value === 'available' && product.availability && stock > 0) ||
          (filter.value === 'hidden' && (!product.availability || stock <= 0));
        return matches && filterMatch;
      });
      list.innerHTML = visible.length ? visible.map(product => `
        <article class="admin-inventory-row">
          <div class="admin-product-info"><strong>${escapeHtml(product.name)}</strong><span>${escapeHtml(product.category)}</span></div>
          <label class="admin-stock-field">Units on hand<input class="input" type="number" min="0" value="${product.stock}" data-stock-value="${escapeHtml(product.id)}" /></label>
          <label class="admin-check"><input type="checkbox" data-stock-availability="${escapeHtml(product.id)}" ${product.availability && product.stock > 0 ? 'checked' : ''} /> Sellable</label>
          <button class="btn btn-small btn-primary" type="button" data-stock-save="${escapeHtml(product.id)}">Save stock</button>
        </article>
      `).join('') : '<p class="text-muted">No inventory items match.</p>';
    }).catch(error => showToast(error.message, 'error'));
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-stock-save]');
    if (!button) return;
    const id = button.dataset.stockSave;
    const stockInput = list.querySelector(`[data-stock-value="${CSS.escape(id)}"]`);
    const availabilityInput = list.querySelector(`[data-stock-availability="${CSS.escape(id)}"]`);
    const stock = Number(stockInput?.value);
    if (!Number.isInteger(stock) || stock < 0) return showToast('Stock must be zero or a positive whole number.', 'error');
    window.bakeryApi.request(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ stock, availability: stock > 0 && Boolean(availabilityInput?.checked) })
    }).then(() => { render(); showToast('Stock updated.'); })
      .catch(error => showToast(error.message, 'error'));
  });
  [search, filter].forEach(input => { input.addEventListener('input', render); input.addEventListener('change', render); });
  render();
});
