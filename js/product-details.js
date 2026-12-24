document.addEventListener('DOMContentLoaded', () => {
  initProductDetails();
});

function initProductDetails() {
  const container = document.getElementById('productDetailContainer');
  const related = document.getElementById('relatedProducts');
  const reviewList = document.getElementById('productReviews');
  if (!container) return;

  const productId = new URLSearchParams(window.location.search).get('id');
  container.innerHTML = '<div class="empty-state"><h2>Loading this bake…</h2></div>';
  window.bakeryApi.product(productId).then((product) => {
    if (!product) throw new Error('We could not find that bake.');
    renderProductDetails(product);
  }).catch((error) => {
    container.innerHTML = `<div class="empty-state"><h2>${escapeHtml(error.message)}</h2><a href="menu.html" class="btn btn-primary">Browse the menu</a></div>`;
    if (related) related.innerHTML = '';
    if (reviewList) reviewList.innerHTML = '';
  });
}

function renderProductDetails(product) {
  const container = document.getElementById('productDetailContainer');
  const related = document.getElementById('relatedProducts');
  const reviewList = document.getElementById('productReviews');

  const currentUser = getData(STORAGE_KEYS.currentUser, null);
  if (currentUser) {
    const recent = getData('bakery_recentlyViewed', []);
    saveData('bakery_recentlyViewed', [product.id, ...recent.filter(id => id !== product.id)].slice(0, 5));
  }

  document.title = `${product.name} | Velvet Crumb Bakery`;
  document.getElementById('productBreadcrumb').textContent = product.name;
  const images = Array.isArray(product.images) ? product.images : [];
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const unavailable = !product.availability || Number(product.stock) <= 0;
  const discount = Number(product.discount || 0);

  container.innerHTML = `
    <div class="gallery-panel">
      <div class="gallery-main">
        <img id="mainProductImage" src="${escapeHtml(images[0] || '')}" alt="${escapeHtml(product.name)}" fetchpriority="high" />
      </div>
      <div class="gallery-thumbs" aria-label="Product photos">
        ${images.map((src, index) => `
          <button type="button" class="gallery-thumb-button ${index === 0 ? 'active' : ''}" data-gallery-image="${escapeHtml(src)}" aria-label="View photo ${index + 1} of ${escapeHtml(product.name)}" aria-pressed="${index === 0}">
            <img src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async" />
          </button>
        `).join('')}
      </div>
    </div>
    <div class="detail-card">
      <p class="label">${escapeHtml(product.category)}</p>
      <h1>${escapeHtml(product.name)}</h1>
      <div class="product-rating" aria-label="${Number(product.rating || 0)} out of 5 stars">★ ${Number(product.rating || 0).toFixed(1)} <a class="review-count-link" href="#product-reviews">(${Number(product.reviewCount || 0)} reviews)</a></div>
      <div class="detail-pricing">
        <span class="price">${formatCurrency(product.price)}</span>
        ${discount ? `<span class="old-price">${formatCurrency(product.price * 100 / (100 - discount))}</span><span class="badge badge-primary">${discount}% off</span>` : ''}
      </div>
      <p class="product-description">${escapeHtml(product.description || '')}</p>
      <p class="detail-stock ${unavailable ? 'stock-out' : 'stock-in'}">${unavailable ? 'Currently unavailable' : `${Number(product.stock)} available in this batch`}</p>
      <div class="stack">
        <div class="form-field">
          <span class="option-label">Choose a size</span>
          <div class="selection-list" role="group" aria-label="Available sizes">
            ${sizes.map((size, index) => `<button class="chip product-option ${index === 0 ? 'active' : ''}" data-product-size="${escapeHtml(size)}" type="button" aria-pressed="${index === 0}">${escapeHtml(size)}</button>`).join('')}
          </div>
        </div>
        <div class="product-type-note"><span class="option-label">Baked as</span><span class="badge badge-muted">${escapeHtml(product.type || 'Bakery classic')}</span></div>
        <div class="detail-actions">
          <div class="quantity-control" aria-label="Quantity selector">
            <button type="button" data-quantity-change="decrease" aria-label="Decrease quantity">−</button>
            <span class="quantity-value" aria-live="polite">1</span>
            <button type="button" data-quantity-change="increase" aria-label="Increase quantity">+</button>
          </div>
          <button class="btn btn-primary" type="button" data-add-to-cart="${escapeHtml(product.id)}" ${unavailable ? 'disabled' : ''}>Add to bag</button>
          <button class="btn btn-secondary" type="button" data-buy-now="${escapeHtml(product.id)}" ${unavailable ? 'disabled' : ''}>Buy now</button>
        </div>
      </div>
      <div class="product-facts">
        <div><strong>Ingredients</strong><p>${escapeHtml((product.ingredients || []).join(', '))}</p></div>
        <div><strong>Allergens</strong><p>${escapeHtml((product.allergens || []).join(', ') || 'Ask us for details')}</p></div>
      </div>
      <div class="form-field product-personalisation">
        <label for="customMessage">Gift message <span class="text-muted">(optional)</span></label>
        <input id="customMessage" class="input" type="text" maxlength="120" placeholder="Happy birthday, Sam!" />
      </div>
      <div class="form-field product-personalisation">
        <label for="specialInstructions">Special instructions <span class="text-muted">(optional)</span></label>
        <textarea id="specialInstructions" class="textarea" rows="3" maxlength="300" placeholder="Add a note for the bakery"></textarea>
      </div>
    </div>
  `;

  const mainImage = container.querySelector('#mainProductImage');
  const galleryButtons = container.querySelectorAll('[data-gallery-image]');
  galleryButtons.forEach((button) => {
    button.addEventListener('click', () => {
      mainImage.src = button.dataset.galleryImage;
      galleryButtons.forEach((item) => {
        item.classList.remove('active');
        item.setAttribute('aria-pressed', 'false');
      });
      button.classList.add('active');
      button.setAttribute('aria-pressed', 'true');
    });
  });

  container.querySelectorAll('[data-quantity-change]').forEach((button) => {
    button.addEventListener('click', () => {
      const quantity = container.querySelector('.quantity-value');
      const next = Number(quantity.textContent || 1) + (button.dataset.quantityChange === 'increase' ? 1 : -1);
      quantity.textContent = String(Math.max(1, Math.min(Number(product.stock) || 1, next)));
    });
  });

  container.querySelectorAll('[data-product-size]').forEach((button) => {
    button.addEventListener('click', () => {
      container.querySelectorAll('[data-product-size]').forEach((option) => {
        option.classList.remove('active');
        option.setAttribute('aria-pressed', 'false');
      });
      button.classList.add('active');
      button.setAttribute('aria-pressed', 'true');
    });
  });

  function addSelectedProduct() {
    const selectedSize = container.querySelector('[data-product-size].active')?.dataset.productSize || '';
    const quantity = Number(container.querySelector('.quantity-value').textContent || 1);
    return addToCart(product.id, quantity, {
      size: selectedSize,
      cakeType: product.type || '',
      customMessage: container.querySelector('#customMessage').value.trim(),
      specialInstructions: container.querySelector('#specialInstructions').value.trim()
    });
  }

  container.querySelector('[data-add-to-cart]').addEventListener('click', addSelectedProduct);
  container.querySelector('[data-buy-now]').addEventListener('click', () => {
    if (addSelectedProduct()) window.location.href = 'checkout.html';
  });

  if (reviewList) {
    window.bakeryApi.reviews(product.id).then((reviews) => {
      reviewList.innerHTML = reviews.length ? reviews.map((review) => {
        const name = escapeHtml(review.customerName || 'Bakery guest');
        const rating = Math.min(5, Math.max(0, Number(review.rating || 5)));
        return `
          <article class="card review-card">
            <div class="review-header">
              <div class="reviewer-meta"><span class="review-avatar" aria-hidden="true">${name.charAt(0).toUpperCase()}</span><strong>${name}</strong></div>
              <span class="stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</span>
            </div>
            ${review.title ? `<h3>${escapeHtml(review.title)}</h3>` : ''}
            <p>${escapeHtml(review.review || '')}</p>
          </article>
        `;
      }).join('') : '<p class="empty-state">No notes yet for this bake. Be the first to share your experience.</p>';
    }).catch(() => {
      reviewList.innerHTML = '<p class="empty-state">Customer notes could not be loaded right now.</p>';
    });
  }

  if (related) {
    window.bakeryApi.products().then((products) => {
      const relatedProducts = products
        .filter(item => item.category === product.category && item.id !== product.id)
        .slice(0, 4);
      related.innerHTML = relatedProducts.map(productCardHTML).join('');
      bindProductCardActions();
    }).catch(() => { related.innerHTML = '<p class="empty-state">Related products could not be loaded right now.</p>'; });
  }
}
