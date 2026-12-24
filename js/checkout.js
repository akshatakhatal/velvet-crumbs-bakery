document.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('pickupDate');
  if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);
  const currentUser = getData(STORAGE_KEYS.currentUser, null);
  if (currentUser) {
    document.getElementById('checkoutName').value = currentUser.name || '';
    document.getElementById('checkoutEmail').value = currentUser.email || '';
    document.getElementById('checkoutPhone').value = currentUser.phone || '';
  }
  renderCheckoutSummary();
  initCheckoutForm();
});

function ensureDemoCustomer({ name, email, phone }) {
  const normalizedEmail = String(email || '').toLowerCase();
  const customers = getData(STORAGE_KEYS.customers, []);
  let customer = customers.find(item => item.email?.toLowerCase() === normalizedEmail);
  if (customer) return customer;

  const user = getData(STORAGE_KEYS.users, []).find(item => item.email?.toLowerCase() === normalizedEmail);
  customer = {
    id: generateId('cust'),
    customerId: user?.customerId || generateCustomerId(),
    name,
    email,
    phone,
    createdAt: new Date().toISOString(),
    status: 'active',
    loyaltyPoints: 0,
    orders: 0
  };
  customers.push(customer);
  saveData(STORAGE_KEYS.customers, customers);
  return customer;
}

function getCheckoutCoupon(subtotal) {
  const savedCoupon = getData(STORAGE_KEYS.appliedCoupon, null);
  if (!savedCoupon?.code) return null;
  const result = applyCouponToOrder(subtotal, savedCoupon.code);
  if (!result.valid) removeData(STORAGE_KEYS.appliedCoupon);
  return result;
}

function renderCheckoutSummary() {
  const summaryBox = document.getElementById('checkoutSummary');
  if (!summaryBox) return;
  const cart = getData(STORAGE_KEYS.cart, []);
  const subtotal = calculateSubtotal(cart);
  const settings = getData(STORAGE_KEYS.settings, {});
  const taxRate = Number(settings.taxRate ?? 0.05);
  const deliveryFee = 0;
  const coupon = getCheckoutCoupon(subtotal);
  const discount = coupon?.valid ? Number(coupon.discount || 0) : 0;
  const tax = calculateTax(subtotal - discount, taxRate);
  const total = calculateGrandTotal({ subtotal, discount, taxRate, deliveryFee });
  const feedback = document.getElementById('checkoutCouponFeedback');
  const input = document.getElementById('couponInput');

  if (coupon?.valid) {
    if (input) input.value = coupon.coupon.code;
    if (feedback) {
      feedback.textContent = `${coupon.coupon.code} applied.`;
      feedback.className = 'coupon-feedback success';
    }
  } else if (feedback && coupon) {
    feedback.textContent = coupon.reason;
    feedback.className = 'coupon-feedback error';
  }

  summaryBox.innerHTML = `
    <h3>Order summary</h3>
    ${cart.map(item => `<div class="summary-row"><span>${escapeHtml(item.name)} × ${Number(item.quantity)}</span><strong>${formatCurrency(item.price * item.quantity)}</strong></div>`).join('') || '<p class="text-muted">Your bag is empty. Add a bake before checkout.</p>'}
    <div class="summary-row"><span>Subtotal</span><strong>${formatCurrency(subtotal)}</strong></div>
    <div class="summary-row"><span>Coupon ${coupon?.valid ? `(${escapeHtml(coupon.coupon.code)})` : ''}</span><strong>− ${formatCurrency(discount)}</strong></div>
    <div class="summary-row"><span>Tax</span><strong>${formatCurrency(tax)}</strong></div>
    <div class="summary-row"><span>Pickup</span><strong>Free</strong></div>
    <div class="summary-row total"><span>Total</span><span>${formatCurrency(total)}</span></div>
  `;
}

function initCheckoutForm() {
  const form = document.getElementById('checkoutForm');
  if (!form) return;

  const feedback = document.getElementById('checkoutCouponFeedback');
  document.getElementById('applyCouponBtn')?.addEventListener('click', () => {
    const input = document.getElementById('couponInput');
    const code = input.value.trim().toUpperCase();
    const subtotal = calculateSubtotal(getData(STORAGE_KEYS.cart, []));
    const result = applyCouponToOrder(subtotal, code);
    if (!result.valid) {
      removeData(STORAGE_KEYS.appliedCoupon);
      renderCheckoutSummary();
      feedback.textContent = result.reason;
      feedback.className = 'coupon-feedback error';
      showToast(result.reason, 'error');
      return;
    }

    saveData(STORAGE_KEYS.appliedCoupon, { code: result.coupon.code });
    renderCheckoutSummary();
    showToast(`Treat code ${result.coupon.code} applied.`);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const cart = getData(STORAGE_KEYS.cart, []);
    if (!cart.length) {
      showToast('Add something sweet to your bag first.', 'error');
      return;
    }

    const formData = new FormData(form);
    const couponCode = String(formData.get('couponCode') || '').trim();
    window.bakeryApi.request('/api/checkout', {
      method: 'POST',
      body: JSON.stringify({
        name: String(formData.get('name') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        phone: String(formData.get('phone') || '').trim(),
        pickupDate: String(formData.get('pickupDate') || ''),
        pickupTime: String(formData.get('pickupTime') || ''),
        instructions: String(formData.get('instructions') || ''),
        couponCode,
        items: cart.map(item => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          size: item.size || '',
          cakeType: item.cakeType || '',
          customMessage: item.customMessage || '',
          specialInstructions: item.specialInstructions || ''
        }))
      })
    }).then((order) => {
      localStorage.removeItem(STORAGE_KEYS.cart);
      removeData(STORAGE_KEYS.appliedCoupon);
      sessionStorage.setItem('bakery_lastPreviewOrderId', order.id);
      sessionStorage.setItem('bakery_lastPreviewOrder', JSON.stringify(order));
      showToast('Your pay-at-counter order was saved.');
      setTimeout(() => {
        window.location.href = 'order-success.html';
      }, 900);
    }).catch(error => showToast(error.message, 'error'));
  });
}

window.renderCheckoutSummary = renderCheckoutSummary;
