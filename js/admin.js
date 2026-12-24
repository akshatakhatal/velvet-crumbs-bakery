document.addEventListener('DOMContentLoaded', () => {
  window.bakeryApi.request('/api/admin/dashboard')
    .then((dashboard) => {
      renderAdminStats(dashboard);
      renderRecentOrders(dashboard.recentOrders);
      renderTopProducts(dashboard.recentOrders);
      renderSalesChart(dashboard.recentOrders);
    })
    .catch(error => showToast(error.message, 'error'));
});

function renderAdminStats(dashboard) {
  const stats = [
    { label: 'Demo revenue', value: formatCurrency(dashboard.totalRevenue) },
    { label: 'Total orders', value: String(dashboard.totalOrders) },
    { label: 'Awaiting payment', value: String(dashboard.unpaidOrders) },
    { label: 'Customers', value: String(dashboard.customers) }
  ];
  const container = document.getElementById('adminStats');
  if (container) container.innerHTML = stats.map(stat => `<div class="stat-card card"><span class="label">${stat.label}</span><strong>${stat.value}</strong></div>`).join('');
}

function renderRecentOrders(orders) {
  const box = document.getElementById('adminRecentOrders');
  if (!box) return;
  box.innerHTML = orders.slice(0, 5).map(order => `<div class="summary-row"><span><a href="admin-orders.html">${escapeHtml(order.id)}</a><small>${escapeHtml(order.customerName || 'Customer')}</small></span><strong>${formatCurrency(order.total)} · ${escapeHtml(order.paymentStatus)}</strong></div>`).join('') || '<p class="text-muted">No demo orders yet.</p>';
}

function renderTopProducts(orders) {
  const sold = new Map();
  orders.forEach(order => (order.items || []).forEach(item => sold.set(item.productId, (sold.get(item.productId) || 0) + Number(item.quantity || 0))));
  const ranked = [...sold.entries()].map(([id, quantity]) => ({ id, name: orders.flatMap(order => order.items || []).find(item => item.productId === id)?.name || id, quantity })).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  const box = document.getElementById('adminTopProducts');
  if (!box) return;
  box.innerHTML = ranked.map(product => `<div class="summary-row"><span>${escapeHtml(product.name)}<small>${product.quantity} pieces ordered</small></span></div>`).join('') || '<p class="text-muted">No product sales yet.</p>';
}

function renderSalesChart(orders) {
  const box = document.getElementById('adminSalesChart');
  if (!box) return;
  orders = (orders || []).filter(order => order.paymentStatus === 'PAID' && order.orderStatus !== 'CANCELLED');
  const groups = new Map();
  orders.forEach(order => {
    const date = new Date(order.createdAt);
    if (Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    groups.set(key, (groups.get(key) || 0) + Number(order.total || 0));
  });
  const months = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  const maximum = Math.max(1, ...months.map(([, total]) => total));
  box.innerHTML = months.length ? `<div class="admin-bar-chart" role="img" aria-label="Monthly paid demo revenue">${months.map(([month, total]) => `<div class="admin-bar-column"><span>${formatCurrency(total)}</span><div class="admin-bar" style="--bar-height:${Math.max(4, total / maximum * 100)}%"></div><small>${escapeHtml(month)}</small></div>`).join('')}</div>` : '<p class="text-muted">Paid demo orders will appear here.</p>';
}
