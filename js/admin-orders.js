document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('adminOrdersList');
  if (!list) return;
  const search = document.getElementById('orderSearch');
  const paymentFilter = document.getElementById('orderPaymentFilter');
  const statusFilter = document.getElementById('orderStatusFilter');
  const statuses = ['ORDER PLACED', 'PREPARING', 'READY FOR PICKUP', 'COMPLETED', 'CANCELLED'];

  function render() {
    const params = new URLSearchParams();
    if (search.value.trim()) params.set('search', search.value.trim());
    if (paymentFilter.value) params.set('paymentStatus', paymentFilter.value);
    if (statusFilter.value) params.set('status', statusFilter.value);
    window.bakeryApi.request(`/api/admin/orders?${params}`).then((orders) => {
    list.innerHTML = orders.length ? orders.map(order => `
      <article class="admin-order-card">
        <div class="admin-order-heading"><div><strong>${escapeHtml(order.id)}</strong><span>${escapeHtml(order.customerName || 'Bakery customer')} · ${escapeHtml(order.customerId || 'No customer ID')}</span></div><strong>${formatCurrency(order.total)}</strong></div>
        <div class="admin-order-meta"><span class="pill ${order.paymentStatus === 'PAID' ? 'pill-success' : 'pill-muted'}">${escapeHtml(order.paymentStatus || 'UNPAID')}</span><span class="pill">${escapeHtml(order.orderStatus || 'ORDER PLACED')}</span><span>Pickup ${escapeHtml(order.pickupDate || 'not scheduled')} · ${escapeHtml(order.pickupTime || '—')}</span></div>
        <details><summary>Order details</summary><div class="admin-order-details">
          <p>${escapeHtml(order.customerEmail || '')} ${escapeHtml(order.customerPhone || '')}</p>
          ${(order.items || []).map(item => `<div class="summary-row"><span>${escapeHtml(item.name)} × ${Number(item.quantity || 0)}${item.size ? ` · ${escapeHtml(item.size)}` : ''}</span><strong>${formatCurrency(Number(item.price || 0) * Number(item.quantity || 0))}</strong></div>`).join('')}
          <div class="summary-row"><span>Subtotal</span><strong>${formatCurrency(order.subtotal)}</strong></div>
          <div class="summary-row"><span>Discount</span><strong>− ${formatCurrency(order.discount)}</strong></div>
          <div class="summary-row"><span>Tax</span><strong>${formatCurrency(order.tax)}</strong></div>
          ${order.notes ? `<p>Note: ${escapeHtml(order.notes)}</p>` : ''}
        </div></details>
        <label class="admin-status-control">Update order status<select class="input" data-order-status="${escapeHtml(order.id)}">${statuses.map(status => `<option ${status === order.orderStatus ? 'selected' : ''}>${status}</option>`).join('')}</select></label>
      </article>
    `).join('') : '<p class="text-muted">No orders match these filters.</p>';
    }).catch(error => showToast(error.message, 'error'));
  }

  list.addEventListener('change', (event) => {
    const select = event.target.closest('[data-order-status]');
    if (!select) return;
    window.bakeryApi.request(`/api/admin/orders/${encodeURIComponent(select.dataset.orderStatus)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ orderStatus: select.value })
    }).then(() => {
      showToast(`Order status updated to ${select.value}.`);
      render();
    }).catch(error => showToast(error.message, 'error'));
  });

  [search, paymentFilter, statusFilter].forEach(input => input.addEventListener('input', render));
  [paymentFilter, statusFilter].forEach(input => input.addEventListener('change', render));
  render();
});
