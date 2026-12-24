function renderOrderSuccess(order) {
  const container = document.getElementById('orderSuccessContainer');
  if (!container) return;
  container.innerHTML = `
    <div class="card success-card" style="max-width:640px; margin:3rem auto; padding:2rem; text-align:center;">
      <div class="success-badge" aria-hidden="true">✓</div>
      <p class="label">A little sweetness is on its way</p>
      <h1>Your order has been placed!</h1>
      <p class="text-muted">Please visit our bakery counter, show your Order ID, and complete your payment.</p>
      <div class="summary-box" style="margin-top:1.5rem;">
        <div class="summary-row"><span>Order ID</span><strong>${escapeHtml(order.id)}</strong></div>
        <div class="summary-row"><span>Customer ID</span><strong>${escapeHtml(order.customerId)}</strong></div>
        <div class="summary-row"><span>Payment status</span><strong>${escapeHtml(order.paymentStatus)}</strong></div>
        <div class="summary-row"><span>Order status</span><strong>${escapeHtml(order.orderStatus)}</strong></div>
        <div class="summary-row"><span>Pickup</span><strong>${escapeHtml(order.pickupDate || 'Not scheduled')} · ${escapeHtml(order.pickupTime || '')}</strong></div>
        ${(order.items || []).map(item => `<div class="summary-row"><span>${escapeHtml(item.name)} × ${Number(item.quantity)}</span><strong>${formatCurrency(item.price * item.quantity)}</strong></div>`).join('')}
        <div class="summary-row total"><span>Total amount</span><strong>${formatCurrency(order.total)}</strong></div>
      </div>
      <p class="checkout-note" style="margin-top:1rem;">This order is saved in the bakery database. No online payment is taken.</p>
      <div class="actions-row" style="justify-content:center; margin-top:1.5rem;">
        <a href="menu.html" class="btn btn-primary">Continue shopping</a>
        <a href="account.html" class="btn btn-secondary">View account</a>
      </div>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('orderSuccessContainer');
  if (!container) return;

  const previewOrderId = sessionStorage.getItem('bakery_lastPreviewOrderId');
  const previewOrderJson = sessionStorage.getItem('bakery_lastPreviewOrder');
  if (previewOrderJson) {
    try {
      const order = JSON.parse(previewOrderJson);
      renderOrderSuccess(order);
      return;
    } catch {}
  }
  if (!previewOrderId) {
    container.innerHTML = '<div class="card success-card" style="max-width:640px; margin:3rem auto; padding:2rem; text-align:center;"><h1>No order preview found</h1><a href="menu.html" class="btn btn-primary">Explore the menu</a></div>';
    return;
  }
  window.bakeryApi.request('/api/account').then(({ profile, orders }) => {
    const order = orders.find(item => item.id === previewOrderId);
    if (!order) throw new Error('Order not found.');

  container.innerHTML = `
    <div class="card success-card" style="max-width:640px; margin:3rem auto; padding:2rem; text-align:center;">
      <div class="success-badge" aria-hidden="true">✓</div>
      <p class="label">A little sweetness is on its way</p>
      <h1>Your order has been placed!</h1>
      <p class="text-muted">Please visit our bakery counter, show your Order ID, and complete your payment.</p>
      <div class="summary-box" style="margin-top:1.5rem;">
        <div class="summary-row"><span>Order ID</span><strong>${escapeHtml(order.id)}</strong></div>
        <div class="summary-row"><span>Customer ID</span><strong>${escapeHtml(order.customerId)}</strong></div>
        <div class="summary-row"><span>Payment status</span><strong>${escapeHtml(order.paymentStatus)}</strong></div>
        <div class="summary-row"><span>Order status</span><strong>${escapeHtml(order.orderStatus)}</strong></div>
        <div class="summary-row"><span>Pickup</span><strong>${escapeHtml(order.pickupDate || 'Not scheduled')} · ${escapeHtml(order.pickupTime || '')}</strong></div>
        ${(order.items || []).map(item => `<div class="summary-row"><span>${escapeHtml(item.name)} × ${Number(item.quantity)}</span><strong>${formatCurrency(item.price * item.quantity)}</strong></div>`).join('')}
        <div class="summary-row total"><span>Total amount</span><strong>${formatCurrency(order.total)}</strong></div>
      </div>
      <p class="checkout-note" style="margin-top:1rem;">This order is saved in the bakery database. No online payment is taken.</p>
      <div class="actions-row" style="justify-content:center; margin-top:1.5rem;">
        <a href="menu.html" class="btn btn-primary">Continue shopping</a>
        <a href="account.html" class="btn btn-secondary">View account</a>
      </div>
    </div>
  `;
  }).catch(() => {
    container.innerHTML = '<div class="card success-card" style="max-width:640px; margin:3rem auto; padding:2rem; text-align:center;"><h1>Order confirmation unavailable</h1><a href="login.html" class="btn btn-primary">Sign in</a></div>';
  });
});
