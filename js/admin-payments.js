document.addEventListener('DOMContentLoaded', () => {
  const search = document.getElementById('paymentOrderSearch');
  const result = document.getElementById('paymentOrderResult');
  if (!search || !result) return;

  function render() {
    const query = search.value.trim().toLowerCase();
    if (!query) { result.innerHTML = '<p class="text-muted">Enter an order or customer ID to begin.</p>'; return; }
    window.bakeryApi.request(`/api/admin/orders?search=${encodeURIComponent(query)}`).then((matches) => {
    if (!matches.length) {
      result.innerHTML = '<p class="text-muted">No matching order found.</p>';
      return;
    }
    result.innerHTML = matches.map(order => `
      <article class="admin-order-card">
        <div class="admin-order-heading"><div><strong>${escapeHtml(order.id)}</strong><span>${escapeHtml(order.customerName || 'Bakery customer')} · ${escapeHtml(order.customerId || 'No customer ID')}</span></div><strong>${formatCurrency(order.total)}</strong></div>
        <div class="admin-order-meta"><span class="pill ${order.paymentStatus === 'PAID' ? 'pill-success' : 'pill-muted'}">${escapeHtml(order.paymentStatus || 'UNPAID')}</span><span class="pill">${escapeHtml(order.orderStatus || 'ORDER PLACED')}</span></div>
        <p>${escapeHtml(order.customerEmail || '')} · ${escapeHtml(order.customerPhone || '')}</p>
        <div>${(order.items || []).map(item => `<div class="summary-row"><span>${escapeHtml(item.name)} × ${Number(item.quantity || 0)}</span><strong>${formatCurrency(Number(item.price || 0) * Number(item.quantity || 0))}</strong></div>`).join('')}</div>
        <p>Pickup: ${escapeHtml(order.pickupDate || 'not scheduled')} · ${escapeHtml(order.pickupTime || '—')}</p>
        ${order.paymentStatus === 'PAID' ? '<p class="payment-confirmation">Payment recorded as paid.</p>' : `<button class="btn btn-primary" type="button" data-mark-paid="${escapeHtml(order.id)}">Mark as paid</button>`}
      </article>
    `).join('');
    }).catch(error => showToast(error.message, 'error'));
  }

  search.addEventListener('input', render);
  result.addEventListener('click', (event) => {
    const button = event.target.closest('[data-mark-paid]');
    if (!button || !window.confirm(`Record counter payment for ${button.dataset.markPaid}?`)) return;
    window.bakeryApi.request(`/api/admin/orders/${encodeURIComponent(button.dataset.markPaid)}/pay`, { method: 'POST' })
      .then(() => {
        showToast(`Counter payment recorded for ${button.dataset.markPaid}.`);
        render();
      })
      .catch(error => showToast(error.message, 'error'));
  });
});
