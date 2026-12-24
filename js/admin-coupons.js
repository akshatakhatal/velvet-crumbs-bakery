document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('adminCouponsList');
  const form = document.getElementById('adminCouponForm');
  if (!list || !form) return;
  let editingId = null;

  function render() {
    window.bakeryApi.request('/api/admin/coupons').then((coupons) => {
      list.innerHTML = coupons.length ? coupons.map(coupon => `
        <article class="admin-product-row">
          <div class="admin-product-info"><strong>${escapeHtml(coupon.code)}</strong><span>${escapeHtml(coupon.description || 'Bakery offer')}</span></div>
          <div><strong>${coupon.type === 'percentage' ? `${coupon.value}%` : formatCurrency(coupon.value)}</strong><span>Min. order ${formatCurrency(coupon.minOrder)}</span></div>
          <div><span class="pill ${coupon.active ? 'pill-success' : 'pill-muted'}">${coupon.active ? 'Enabled' : 'Disabled'}</span><span class="pill">Ends ${formatDate(coupon.expiryDate)}</span></div>
          <div class="admin-row-actions">
            <button type="button" class="btn btn-small btn-secondary" data-coupon-edit="${escapeHtml(coupon.id)}">Edit</button>
            <button type="button" class="btn btn-small btn-secondary" data-coupon-toggle="${escapeHtml(coupon.id)}">${coupon.active ? 'Disable' : 'Enable'}</button>
            <button type="button" class="btn btn-small btn-secondary" data-coupon-delete="${escapeHtml(coupon.id)}">Delete</button>
          </div>
        </article>
      `).join('') : '<p class="text-muted">No offers created yet.</p>';
    }).catch(error => showToast(error.message, 'error'));
  }

  form.addEventListener('submit', (event) => {
    event.preventEvent?.();
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const payload = {
      code: String(values.get('code')).trim(),
      type: String(values.get('type')),
      value: Number(values.get('value')),
      minOrder: Number(values.get('minOrder') || 0),
      maxDiscount: Number(values.get('maxDiscount') || 0),
      expiryDate: String(values.get('expiryDate')),
      usageLimit: Number(values.get('usageLimit')),
      description: String(values.get('description') || '').trim(),
      active: form.elements.active.checked
    };
    const wasEditing = Boolean(editingId);
    const path = editingId ? `/api/admin/coupons/${encodeURIComponent(editingId)}` : '/api/admin/coupons';
    window.bakeryApi.request(path, { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(payload) })
      .then(() => { form.reset(); editingId = null; render(); showToast(wasEditing ? 'Offer updated.' : 'Offer created.'); })
      .catch(error => showToast(error.message, 'error'));
  });

  list.addEventListener('click', (event) => {
    const edit = event.target.closest('[data-coupon-edit]');
    const toggle = event.target.closest('[data-coupon-toggle]');
    const remove = event.target.closest('[data-coupon-delete]');
    const id = edit?.dataset.couponEdit || toggle?.dataset.couponToggle || remove?.dataset.couponDelete;
    if (!id) return;
    if (remove) {
      if (!window.confirm('Delete this offer?')) return;
      window.bakeryApi.request(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' })
        .then(() => { render(); showToast('Offer deleted.'); }).catch(error => showToast(error.message, 'error'));
      return;
    }
    if (toggle) {
      window.bakeryApi.request('/api/admin/coupons').then((coupons) => {
        const coupon = coupons.find(item => item.id === id);
        if (!coupon) return;
        window.bakeryApi.request(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ active: !coupon.active }) })
          .then(() => { render(); showToast('Offer status updated.'); }).catch(error => showToast(error.message, 'error'));
      });
      return;
    }
    if (edit) {
      window.bakeryApi.request('/api/admin/coupons').then((coupons) => {
        const coupon = coupons.find(item => item.id === id);
        if (!coupon) return;
        editingId = coupon.id;
        ['code', 'type', 'value', 'minOrder', 'maxDiscount', 'expiryDate', 'usageLimit', 'description'].forEach(key => {
          if (form.elements[key]) form.elements[key].value = coupon[key] ?? '';
        });
        form.elements.active.checked = Boolean(coupon.active);
        document.getElementById('couponFormHeading').textContent = `Edit ${coupon.code}`;
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  });

  document.getElementById('cancelCouponEdit')?.addEventListener('click', () => {
    editingId = null;
    form.reset();
  });
  render();
});
