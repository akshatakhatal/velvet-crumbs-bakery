document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('customerOffers');
  if (!container) return;
  container.innerHTML = '<div class="empty-state"><h2>Loading offers…</h2></div>';
  window.bakeryApi.coupons().then((offers) => {
  container.innerHTML = offers.length ? offers.map(coupon => `
    <article class="offer-card">
      <div class="offer-card-top"><span class="offer-mark" aria-hidden="true">✳</span><span class="badge badge-muted">${coupon.code.toLowerCase().includes('birthday') ? 'Birthday treat' : 'Bakery offer'}</span></div>
      <p class="label">${coupon.type === 'fixed' ? `${formatCurrency(coupon.value)} off` : `${Number(coupon.value)}% off`}</p>
      <h2>${escapeHtml(coupon.description || 'A little something sweet')}</h2>
      <p class="text-muted">Use <strong>${escapeHtml(coupon.code)}</strong> on orders over ${formatCurrency(coupon.minOrder || 0)}.</p>
      <div class="offer-card-footer"><span>Ends ${formatDate(coupon.expiryDate)}</span><a class="btn btn-outline btn-sm" href="menu.html">Shop now</a></div>
    </article>
  `).join('') : '<div class="empty-state"><h2>No active offers today</h2><p>Check back soon for something sweet.</p><a class="btn btn-primary" href="menu.html">Browse the menu</a></div>';
  }).catch(error => {
    container.innerHTML = `<div class="empty-state"><h2>Offers unavailable</h2><p>${escapeHtml(error.message)}</p></div>`;
  });
});
