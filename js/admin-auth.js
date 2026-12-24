seedStorage();

document.addEventListener('DOMContentLoaded', () => {
  const page = window.location.pathname.split('/').pop();
  if (page === 'admin-login.html') return;
  window.bakeryApi.request('/api/admin/me').catch(() => {
    window.location.replace(`admin-login.html?next=${encodeURIComponent(page || 'admin.html')}`);
  });

  const sidebar = document.querySelector('.admin-sidebar');
  if (sidebar) {
    const nav = sidebar.querySelector('.admin-nav');
    const links = [
      ['admin.html', 'Dashboard'],
      ['admin-orders.html', 'Orders'],
      ['admin-customers.html', 'Customers'],
      ['admin-products.html', 'Products'],
      ['admin-offers.html', 'Offers'],
      ['admin-payments.html', 'Payments'],
      ['admin-reports.html', 'Reports'],
      ['admin-inventory.html', 'Inventory'],
      ['admin-reviews.html', 'Reviews'],
      ['admin-settings.html', 'Settings']
    ];
    nav.innerHTML = links.map(([href, label]) => `
      <a href="${href}" class="${page === href ? 'active' : ''}" ${page === href ? 'aria-current="page"' : ''}>${label}</a>
    `).join('') + '<button class="admin-signout" type="button" data-admin-signout>Sign out</button>';
    if (!sidebar.querySelector('.admin-storefront-link')) {
      const storefront = document.createElement('a');
      storefront.className = 'admin-storefront-link';
      storefront.href = 'index.html';
      storefront.textContent = '← View storefront';
      sidebar.appendChild(storefront);
    }
    sidebar.querySelector('[data-admin-signout]').addEventListener('click', () => {
      window.bakeryApi.request('/api/auth/logout', { method: 'POST' })
        .finally(() => { window.location.href = 'admin-login.html'; });
    });
  }
});
