document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('adminReviewsList');
  const search = document.getElementById('reviewSearch');
  const statusFilter = document.getElementById('reviewStatusFilter');
  if (!list || !search || !statusFilter) return;

  function getStatus(review) {
    if (review.status === 'rejected') return 'rejected';
    if (review.status === 'approved' || review.approved === true || !review.status) return 'approved';
    return 'pending';
  }

  function render() {
    const query = search.value.trim().toLowerCase();
    window.bakeryApi.request('/api/admin/reviews').then((allReviews) => {
      const reviews = allReviews.filter((review) => {
        const productName = review.product?.name || 'Bakery favourite';
        const customerName = review.customerName || 'Customer';
        const searchable = `${customerName} ${productName} ${review.title || ''} ${review.review || ''}`.toLowerCase();
        return searchable.includes(query) && (!statusFilter.value || getStatus(review) === statusFilter.value);
      });

      list.innerHTML = reviews.length ? reviews.map((review) => {
        const status = getStatus(review);
        const productName = review.product?.name || 'Bakery favourite';
        const customerName = review.customerName || 'Customer';
        const rating = Math.min(5, Math.max(0, Number(review.rating || 0)));
        const reviewText = review.review || '';
      return `<article class="admin-review-row">
        <div class="admin-review-content">
          <div class="admin-review-heading"><div><strong>${escapeHtml(review.title || 'Customer review')}</strong><span>${escapeHtml(customerName)} · ${escapeHtml(productName)} · ${formatDate(review.createdAt)}</span></div><span class="pill ${status === 'approved' ? 'pill-success' : status === 'rejected' ? 'pill-muted' : 'pill-warning'}">${status === 'rejected' ? 'Hidden' : status}</span></div>
          <div class="admin-review-stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
          <p>${escapeHtml(reviewText)}</p>
        </div>
        <div class="admin-row-actions">
          ${status !== 'approved' ? `<button type="button" class="btn btn-small btn-primary" data-review-status="${escapeHtml(review.id)}" data-next-status="approved">Approve</button>` : ''}
          ${status !== 'rejected' ? `<button type="button" class="btn btn-small btn-secondary" data-review-status="${escapeHtml(review.id)}" data-next-status="rejected">Hide</button>` : ''}
          ${status !== 'pending' ? `<button type="button" class="btn btn-small btn-secondary" data-review-status="${escapeHtml(review.id)}" data-next-status="pending">Return to pending</button>` : ''}
          <button type="button" class="btn btn-small btn-secondary" data-review-delete="${escapeHtml(review.id)}">Delete</button>
        </div>
      </article>`;
      }).join('') : '<p class="text-muted">No reviews match your search.</p>';
    }).catch(error => showToast(error.message, 'error'));
  }

  list.addEventListener('click', (event) => {
    const statusButton = event.target.closest('[data-review-status]');
    const deleteButton = event.target.closest('[data-review-delete]');
    const reviewId = statusButton?.dataset.reviewStatus || deleteButton?.dataset.reviewDelete;
    if (!reviewId) return;

    if (statusButton) {
      window.bakeryApi.request(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: statusButton.dataset.nextStatus })
      }).then(() => { render(); showToast('Review status updated.'); })
        .catch(error => showToast(error.message, 'error'));
    } else if (deleteButton && window.confirm('Delete this review from the demo data?')) {
      window.bakeryApi.request(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' })
        .then(() => { render(); showToast('Review deleted.'); })
        .catch(error => showToast(error.message, 'error'));
    }
  });

  search.addEventListener('input', render);
  statusFilter.addEventListener('change', render);
  render();
});
