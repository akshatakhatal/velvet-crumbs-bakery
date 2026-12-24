document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('adminCustomersList');
  const search = document.getElementById('customerSearch');
  const profile = document.getElementById('adminCustomerProfile');
  if (!list || !search || !profile) return;
  let selectedCustomerId = '';

  function render() {
    const query = search.value.trim().toLowerCase();
    window.bakeryApi.request('/api/admin/customers').then((allCustomers) => {
    window.__ADMIN_CUSTOMERS__ = allCustomers;
    const customers = allCustomers.filter(customer =>
      `${customer.customerId} ${customer.name} ${customer.email} ${customer.phone}`.toLowerCase().includes(query)
    );
    const orders = customers.flatMap(customer => customer.orders || []);
    list.innerHTML = customers.length ? customers.map(customer => {
      const customerOrders = orders.filter(order => order.customerId === customer.customerId);
      const paidTotal = customerOrders.filter(order => order.paymentStatus === 'PAID' && order.orderStatus !== 'CANCELLED').reduce((sum, order) => sum + Number(order.total || 0), 0);
      return `<button type="button" class="admin-customer-row" data-customer-profile="${escapeHtml(customer.customerId)}">
        <span><strong>${escapeHtml(customer.name)}</strong><small>${escapeHtml(customer.customerId)} · ${escapeHtml(customer.email)}</small></span>
        <span>${customerOrders.length} orders</span><strong>${formatCurrency(paidTotal)} paid</strong><span class="pill">${escapeHtml(customer.status || 'active')}</span>
      </button>`;
    }).join('') : '<p class="text-muted">No customers match your search.</p>';
    renderProfile();
    }).catch(error => showToast(error.message, 'error'));
  }

  function renderProfile() {
    const customer = (window.__ADMIN_CUSTOMERS__ || []).find(item => item.customerId === selectedCustomerId);
    if (!customer) {
      profile.innerHTML = '';
      return;
    }
    const customerOrders = customer.orders || [];
    profile.innerHTML = `<section class="admin-customer-profile"><div class="admin-section-heading"><div><p class="label">Customer profile</p><h2>${escapeHtml(customer.name)}</h2></div><button type="button" class="btn btn-small btn-secondary" data-profile-close>Close</button></div>
      <p><strong>${escapeHtml(customer.customerId)}</strong> · ${escapeHtml(customer.email)} · ${escapeHtml(customer.phone || 'No phone saved')}</p>
      <div class="admin-customer-stats"><span>${customerOrders.length}<small>Total orders</small></span><span>${Number(customer.loyaltyPoints || 0)}<small>Loyalty points</small></span><span>${formatCurrency(customerOrders.filter(order => order.paymentStatus === 'PAID' && order.orderStatus !== 'CANCELLED').reduce((sum, order) => sum + Number(order.total || 0), 0))}<small>Paid spend</small></span></div>
      <h3>Order history</h3>${customerOrders.length ? customerOrders.map(order => `<div class="summary-row"><span>${escapeHtml(order.id)} · ${escapeHtml(order.orderStatus)}</span><strong>${formatCurrency(order.total)} · ${escapeHtml(order.paymentStatus)}</strong></div>`).join('') : '<p class="text-muted">No demo orders yet.</p>'}
    </section>`;
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-customer-profile]');
    if (!button) return;
    selectedCustomerId = button.dataset.customerProfile;
    renderProfile();
  });
  profile.addEventListener('click', event => {
    if (event.target.closest('[data-profile-close]')) {
      selectedCustomerId = '';
      renderProfile();
    }
  });
  search.addEventListener('input', render);
  render();
});
