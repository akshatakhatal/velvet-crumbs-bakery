document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('reviewsList');
  if (!list) return;
  window.bakeryApi.reviews().then((reviews) => {
    list.innerHTML = reviews.length ? reviews.map(review => {
      const customerName = escapeHtml(review.customerName || 'Customer');
      const reviewText = escapeHtml(review.review || 'Loved it!');
      const productName = escapeHtml(review.product?.name || 'Signature collection');
      const rating = Math.min(5, Math.max(0, Number(review.rating || 5)));
      const title = escapeHtml(review.title || '');
      return `
        <article class="card review-card">
          <div class="review-header">
            <div class="review-avatar">${customerName.charAt(0).toUpperCase()}</div>
            <div><strong>${customerName}</strong><div class="stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div></div>
          </div>
          ${title ? `<h3>${title}</h3>` : ''}
          <p>${reviewText}</p>
          <span class="text-muted">${productName}</span>
        </article>
      `;
    }).join('') : '<p class="empty-state">No approved customer reviews yet.</p>';
  }).catch(error => {
    list.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
  });
});
