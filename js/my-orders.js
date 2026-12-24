document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('customerOrders');
  if (!container) return;
  window.bakeryApi.request('/api/account').then(({ profile, orders }) => {

  container.innerHTML = orders.length ? orders.map(order => `
    <article class="customer-order-card">
      <div class="customer-order-head">
        <div><p class="label">Order</p><h2>${escapeHtml(order.id)}</h2><span class="small text-muted">Placed ${formatDate(order.createdAt)}</span></div>
        <span class="status-badge ${String(order.paymentStatus).toLowerCase() === 'paid' ? 'delivered' : 'pending'}">${escapeHtml(order.paymentStatus || 'UNPAID')}</span>
      </div>
      <div class="customer-order-products">${(order.items || []).map(item => `
        <div class="summary-row"><span>${escapeHtml(item.name)} × ${Number(item.quantity)}${item.size ? ` · ${escapeHtml(item.size)}` : ''}</span><strong>${formatCurrency(Number(item.price) * Number(item.quantity))}</strong></div>
      `).join('')}</div>
      <div class="customer-order-meta">
        <span>Customer ID <strong>${escapeHtml(order.customerId || profile.customerId || '')}</strong></span>
        <span>Order status <strong>${escapeHtml(order.orderStatus || 'ORDER PLACED')}</strong></span>
        <span>Pickup <strong>${escapeHtml(order.pickupDate || '—')} ${escapeHtml(order.pickupTime || '')}</strong></span>
        <span>Total <strong>${formatCurrency(order.total)}</strong></span>
      </div>
      <p class="small text-muted">Pay at counter when you collect your order.</p>
    </article>
  `).join('') : '<div class="empty-state"><h2>No orders just yet</h2><p>Your next bakery favourite is waiting.</p><a href="menu.html" class="btn btn-primary">Explore the menu</a></div>';
  }).catch(() => {
    container.innerHTML = '<div class="empty-state"><h2>Sign in to find your orders.</h2><a class="btn btn-primary" href="login.html">Sign in</a></div>';
  });
});
