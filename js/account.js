document.addEventListener('DOMContentLoaded', () => {
  const profile = document.getElementById('accountProfile');
  const ordersBox = document.getElementById('accountOrders');
  if (!profile || !ordersBox) return;

  window.bakeryApi.request('/api/account')
    .then(({ profile: customerProfile, orders }) => renderAccount(customerProfile, orders))
    .catch(() => renderSignedOutAccount());
});

function renderSignedOutAccount() {
  const profile = document.getElementById('accountProfile');
  const ordersBox = document.getElementById('accountOrders');
  const welcome = document.getElementById('accountWelcome');
  const statsBox = document.getElementById('accountStats');
  const offersBox = document.getElementById('accountOffers');
  const activityBox = document.getElementById('accountActivity');
  if (welcome) welcome.textContent = 'Sign in to see your bakery account.';
  profile.innerHTML = '<div class="empty-state"><p>Your profile and order history live here.</p><a class="btn btn-primary" href="login.html">Sign in or register</a></div>';
  ordersBox.innerHTML = '<p class="text-muted">Sign in to see your orders.</p>';
  if (statsBox) statsBox.innerHTML = '';
  if (offersBox) offersBox.innerHTML = '<a href="offers.html" class="btn btn-outline btn-sm">Explore current offers</a>';
  if (activityBox) activityBox.innerHTML = '<p class="text-muted">Your recent bakery activity will show here.</p>';
}

function renderAccount(customerProfile, orders) {
  const profile = document.getElementById('accountProfile');
  const ordersBox = document.getElementById('accountOrders');
  const welcome = document.getElementById('accountWelcome');
  const statsBox = document.getElementById('accountStats');
  const offersBox = document.getElementById('accountOffers');
  const activityBox = document.getElementById('accountActivity');
  const customerId = customerProfile.customerId;
  const paidOrders = orders.filter(order => String(order.paymentStatus).toUpperCase() === 'PAID' && order.orderStatus !== 'CANCELLED');
  const loyaltyPoints = Number(customerProfile.loyaltyPoints || 0);

  window.bakeryApi.coupons().then((activeOffers) => {
    if (offersBox) {
      offersBox.innerHTML = activeOffers.length ? activeOffers.slice(0, 3).map(coupon => `
        <div class="account-offer"><strong>${escapeHtml(coupon.code)}</strong><span>${coupon.type === 'fixed' ? formatCurrency(coupon.value) : `${Number(coupon.value)}%`} off · Ends ${formatDate(coupon.expiryDate)}</span></div>
      `).join('') : '<p class="text-muted">No active offers at the moment.</p>';
    }
  }).catch(() => {});

  if (welcome) welcome.textContent = `Welcome back, ${customerProfile.name || 'friend'}.`;
  if (statsBox) {
    statsBox.innerHTML = `
      <article class="account-stat"><span>Customer ID</span><strong>${escapeHtml(customerId)}</strong></article>
      <article class="account-stat"><span>Orders</span><strong>${orders.length}</strong></article>
      <article class="account-stat"><span>Loyalty points</span><strong>${loyaltyPoints}</strong></article>
      <article class="account-stat"><span>Paid to date</span><strong>${formatCurrency(paidOrders.reduce((sum, order) => sum + Number(order.total || 0), 0))}</strong></article>
    `;
  }

  profile.innerHTML = `
    <div class="profile-row"><strong>Customer ID</strong><span>${escapeHtml(customerId)}</span></div>
    <div class="profile-row"><strong>Name</strong><span>${escapeHtml(customerProfile.name || '')}</span></div>
    <div class="profile-row"><strong>Email</strong><span>${escapeHtml(customerProfile.email || '')}</span></div>
    <div class="profile-row"><strong>Phone</strong><span>${escapeHtml(customerProfile.phone || 'Not added')}</span></div>
    <div class="profile-row"><strong>Member since</strong><span>${formatDate(customerProfile.createdAt)}</span></div>
    <button class="btn btn-outline btn-sm account-signout" type="button" data-account-logout>Sign out</button>
  `;

  ordersBox.innerHTML = orders.length ? orders.slice(0, 3).map(order => `
    <div class="summary-row">
      <span><a href="my-orders.html">${escapeHtml(order.id)}</a><small class="account-order-date">${formatDate(order.createdAt)}</small></span>
      <strong>${escapeHtml(order.orderStatus || 'ORDER PLACED')}</strong>
    </div>
  `).join('') : '<p class="text-muted">No orders yet. Your next favourite is waiting.</p>';
  if (activityBox) {
    activityBox.innerHTML = orders.length ? orders.slice(0, 4).map(order => `
      <div class="activity-row"><span class="activity-dot" aria-hidden="true"></span><span>Order <strong>${escapeHtml(order.id)}</strong> · ${escapeHtml(order.orderStatus || 'ORDER PLACED')} <small>${formatDate(order.updatedAt || order.createdAt)}</small></span></div>
    `).join('') : '<p class="text-muted">No recent activity yet.</p>';
  }

  profile.querySelector('[data-account-logout]').addEventListener('click', () => {
    window.bakeryApi.request('/api/auth/logout', { method: 'POST' })
      .finally(() => window.location.href = 'login.html');
  });
}
