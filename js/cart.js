document.addEventListener('DOMContentLoaded', () => {
  renderCart();
});

function renderCart() {
  const cartItemsEl = document.getElementById('cartItems');
  const summaryEl = document.getElementById('cartSummary');
  if (!cartItemsEl || !summaryEl) return;

  const cart = getData(STORAGE_KEYS.cart, []);
  if (!cart.length) {
    removeData(STORAGE_KEYS.appliedCoupon);
    cartItemsEl.innerHTML = '<div class="empty-state"><h3>Your cart is waiting for something sweet.</h3><a href="menu.html" class="btn btn-primary">Explore menu</a></div>';
    summaryEl.innerHTML = '<div class="summary-box"><h3>Cart summary</h3><p class="text-muted">No items yet.</p></div>';
    return;
  }

  const subtotal = calculateSubtotal(cart);
  const settings = getData(STORAGE_KEYS.settings, {});
  const taxRate = Number(settings.taxRate ?? 0.05);
  const deliveryFee = 0;
  const savedCoupon = getData(STORAGE_KEYS.appliedCoupon, null);
  const couponResult = savedCoupon ? applyCouponToOrder(subtotal, savedCoupon.code) : null;
  const couponDiscount = couponResult?.valid ? Number(couponResult.discount || 0) : 0;
  if (savedCoupon && !couponResult?.valid) removeData(STORAGE_KEYS.appliedCoupon);
  const tax = calculateTax(subtotal - couponDiscount, taxRate);
  const total = calculateGrandTotal({ subtotal, discount: couponDiscount, taxRate, deliveryFee });

  cartItemsEl.innerHTML = cart.map(item => `
    <div class="cart-item">
      <img src="${escapeHtml(item.image || '')}" alt="${escapeHtml(item.name)}" />
      <div>
        <h3>${escapeHtml(item.name)}</h3>
        <div class="small text-muted">${escapeHtml(item.category || '')}</div>
        ${item.size ? `<p class="variant-summary">Size: ${escapeHtml(item.size)}${item.cakeType ? ` · ${escapeHtml(item.cakeType)}` : ''}</p>` : ''}
        ${item.customMessage ? `<p class="custom-message-summary">Gift note: “${escapeHtml(item.customMessage)}”</p>` : ''}
        <div class="product-pricing">
          <span class="price">${formatCurrency(item.price)}</span>
        </div>
      </div>
      <div style="display:grid; gap:0.6rem; justify-items:end;">
        <div class="quantity-control">
          <button type="button" data-cart-change="${escapeHtml(item.variantKey || item.productId)}" data-direction="-1" aria-label="Decrease ${escapeHtml(item.name)} quantity">−</button>
          <span class="quantity-value" aria-live="polite">${Number(item.quantity)}</span>
          <button type="button" data-cart-change="${escapeHtml(item.variantKey || item.productId)}" data-direction="1" aria-label="Increase ${escapeHtml(item.name)} quantity">+</button>
        </div>
        <div><strong>${formatCurrency(item.price * item.quantity)}</strong></div>
        <div class="button-row">
          <button class="btn btn-outline btn-sm" type="button" data-cart-remove="${escapeHtml(item.variantKey || item.productId)}">Remove</button>
        </div>
      </div>
    </div>
  `).join('');

  summaryEl.innerHTML = `
    <h3>Order summary</h3>
    <div class="summary-row"><span>Subtotal</span><strong>${formatCurrency(subtotal)}</strong></div>
    <div class="summary-row"><span>Coupon discount</span><strong>- ${formatCurrency(couponDiscount)}</strong></div>
    <div class="summary-row"><span>Tax</span><strong>${formatCurrency(tax)}</strong></div>
    <div class="summary-row"><span>Pickup</span><strong>Free</strong></div>
    <div class="summary-row total"><span>Grand total</span><span>${formatCurrency(total)}</span></div>
    <div class="coupon-entry">
      <input class="input" id="cartCouponInput" type="text" aria-label="Coupon code" placeholder="Enter a promo code" value="${couponResult?.valid ? escapeHtml(couponResult.coupon.code) : ''}" />
      <button class="btn btn-secondary btn-sm" id="cartApplyCoupon" type="button">Apply</button>
    </div>
    <p class="coupon-feedback ${couponResult?.valid ? 'success' : ''}" id="cartCouponFeedback" aria-live="polite">${couponResult?.valid ? `${escapeHtml(couponResult.coupon.code)} applied.` : 'Have a treat code? Add it here.'}</p>
    <div class="button-row" style="margin-top:1rem;">
      <a href="menu.html" class="btn btn-secondary">Continue Shopping</a>
      <a href="checkout.html" class="btn btn-primary">Proceed to Checkout</a>
    </div>
  `;

  document.querySelectorAll('[data-cart-change]').forEach((button) => {
    button.addEventListener('click', () => {
      const variantKey = button.dataset.cartChange;
      const direction = Number(button.dataset.direction);
      updateCartQuantity(variantKey, direction);
    });
  });

  document.querySelectorAll('[data-cart-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      removeCartItem(button.dataset.cartRemove);
    });
  });

  const applyCouponButton = document.getElementById('cartApplyCoupon');
  applyCouponButton?.addEventListener('click', () => {
    const code = document.getElementById('cartCouponInput').value.trim().toUpperCase();
    const result = applyCouponToOrder(calculateSubtotal(getData(STORAGE_KEYS.cart, [])), code);
    if (!result.valid) {
      removeData(STORAGE_KEYS.appliedCoupon);
      renderCart();
      const feedback = document.getElementById('cartCouponFeedback');
      feedback.textContent = result.reason;
      feedback.classList.add('error');
      showToast(result.reason, 'error');
      return;
    }
    saveData(STORAGE_KEYS.appliedCoupon, { code: result.coupon.code });
    renderCart();
    showToast(`Treat code ${result.coupon.code} applied.`);
  });
}

function updateCartQuantity(variantKey, direction) {
  const cart = getData(STORAGE_KEYS.cart, []);
  const index = cart.findIndex(item => (item.variantKey || item.productId) === variantKey);
  if (index < 0) return;
  if (direction > 0) {
    const product = getProductById(getData(STORAGE_KEYS.products, []), cart[index].productId);
    if (product && cart[index].quantity >= Number(product.stock)) {
      showToast(`Only ${product.stock} left in this batch.`, 'error');
      return;
    }
  }
  cart[index].quantity += direction;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
  }
  saveData(STORAGE_KEYS.cart, cart);
  renderCart();
  initCartCounters();
}

function removeCartItem(variantKey) {
  const cart = getData(STORAGE_KEYS.cart, []).filter(item => (item.variantKey || item.productId) !== variantKey);
  saveData(STORAGE_KEYS.cart, cart);
  renderCart();
  initCartCounters();
}

window.renderCart = renderCart;
