document.addEventListener('DOMContentLoaded', () => {
  window.bakeryApi.request('/api/admin/reports')
    .then((report) => renderReports(report))
    .catch(error => showToast(error.message, 'error'));
});

function renderReports(report) {
  document.getElementById('reportStats').innerHTML = [
    ['Paid revenue', formatCurrency(report.paidRevenue)],
    ['Orders', String(report.totalOrders)],
    ['Paid orders', String(report.paidOrders)],
    ['Customers', String(report.customers)]
  ].map(([label, value]) => `<div class="stat-card card"><span class="label">${label}</span><strong>${value}</strong></div>`).join('');

  document.getElementById('reportRevenueChart').innerHTML = `<div class="admin-metric-bar"><span>Paid revenue</span><div><i style="width:100%"></i></div><strong>${formatCurrency(report.paidRevenue)}</strong></div>`;
  document.getElementById('reportOrderChart').innerHTML = `<div class="admin-metric-bar"><span>Paid orders</span><div><i style="width:${report.totalOrders ? report.paidOrders / report.totalOrders * 100 : 0}%"></i></div><strong>${report.paidOrders}</strong></div><div class="admin-metric-bar"><span>Unpaid orders</span><div><i style="width:${report.totalOrders ? report.unpaidOrders / report.totalOrders * 100 : 0}%"></i></div><strong>${report.unpaidOrders}</strong></div>`;
  document.getElementById('reportProducts').innerHTML = report.bestsellingProducts.map(product => `<div class="summary-row"><span>${escapeHtml(product.name)}<small>${product.quantity} pieces ordered</small></span></div>`).join('') || '<p class="text-muted">No product sales yet.</p>';
}
