function formatCurrency(value) {
  return `₹${roundMoney(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function generateId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function nextDemoSequence(storageKey, prefix, firstValue, records, property = 'customerId') {
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  const highestExisting = (records || []).reduce((highest, record) => {
    const match = pattern.exec(String(record?.[property] || record?.id || ''));
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, firstValue - 1);
  const next = Math.max(Number(localStorage.getItem(storageKey)) || firstValue, highestExisting + 1);
  localStorage.setItem(storageKey, String(next + 1));
  return `${prefix}${String(next).padStart(5, '0')}`;
}

function generateCustomerId() {
  const users = getData(STORAGE_KEYS.users, []);
  const customers = getData(STORAGE_KEYS.customers, []);
  return nextDemoSequence('bakery_customer_sequence', 'BKY-CUS-', 10001, [...users, ...customers]);
}

function generateOrderId() {
  const orders = getData(STORAGE_KEYS.orders, []);
  return nextDemoSequence('bakery_order_sequence', 'BKY-ORD-', 20581, orders, 'id');
}

function awardLoyaltyForOrder(order, customers, users) {
  if (!order || order.paymentStatus !== 'PAID' || order.orderStatus !== 'COMPLETED' || order.loyaltyPointsAwarded !== undefined) return 0;
  const customerRecords = customers || getData(STORAGE_KEYS.customers, []);
  const userRecords = users || getData(STORAGE_KEYS.users, []);
  const customer = customerRecords.find(item => item.customerId === order.customerId) ||
    customerRecords.find(item => item.email?.toLowerCase() === order.customerEmail?.toLowerCase());
  if (!customer) return 0;
  const points = Math.floor(Number(order.total || 0) / 100);
  customer.loyaltyPoints = Number(customer.loyaltyPoints || 0) + points;
  order.loyaltyPointsAwarded = points;
  const user = userRecords.find(item => item.customerId === customer.customerId);
  if (user) user.loyaltyPoints = customer.loyaltyPoints;
  if (!customers) saveData(STORAGE_KEYS.customers, customerRecords);
  if (!users) saveData(STORAGE_KEYS.users, userRecords);
  return points;
}

function toTitleCase(value) {
  return value ? value.replace(/\b\w/g, c => c.toUpperCase()) : '';
}

function calculateSubtotal(items) {
  return roundMoney((items || []).reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0));
}

function calculateDiscount(subtotal, couponData) {
  if (!couponData) return 0;
  const rule = couponData;
  let value = rule.type === 'fixed' ? rule.value : (subtotal * rule.value) / 100;
  value = Math.min(value, Number(rule.maxDiscount || value));
  return roundMoney(Math.min(value, subtotal));
}

function calculateTax(subtotal, taxRate = 0.05) {
  return roundMoney(subtotal * taxRate);
}

function calculateGrandTotal({ subtotal, discount = 0, taxRate = 0.05, deliveryFee = 0 }) {
  const discounted = Math.max(0, subtotal - discount);
  return roundMoney(discounted + calculateTax(discounted, taxRate) + deliveryFee);
}

function getOrderStatusIndex(status) {
  const statuses = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Out for Delivery', 'Delivered', 'Cancelled'];
  const index = statuses.indexOf(status);
  return index >= 0 ? index : 0;
}

function getProductById(products, productId) {
  return (products || []).find(product => product.id === productId);
}

function isCouponCurrentlyAvailable(coupon) {
  if (!coupon?.active || Number(coupon.usedCount || 0) >= Number(coupon.usageLimit ?? Infinity)) return false;
  const now = new Date();
  const startValue = String(coupon.startDate || '');
  const expiryValue = String(coupon.expiryDate || '');
  const startsAt = startValue ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(startValue) ? `${startValue}T00:00:00` : startValue) : null;
  const expiresAt = expiryValue ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(expiryValue) ? `${expiryValue}T23:59:59` : expiryValue) : null;
  return (!startsAt || (!Number.isNaN(startsAt.getTime()) && startsAt <= now)) &&
    (!expiresAt || (!Number.isNaN(expiresAt.getTime()) && expiresAt >= now));
}

function getActiveCoupon(couponCode) {
  const coupons = getData(STORAGE_KEYS.coupons, []);
  const code = String(couponCode || '').trim().toUpperCase();
  return coupons.find(coupon => String(coupon.code || '').toUpperCase() === code && isCouponCurrentlyAvailable(coupon));
}

function applyCouponToOrder(subtotal, couponCode) {
  const coupon = getActiveCoupon(couponCode);
  if (!coupon) return { valid: false, reason: 'Invalid or expired coupon', coupon: null, discount: 0 };
  if (subtotal < coupon.minOrder) return { valid: false, reason: 'Coupon minimum order not met', coupon: null, discount: 0 };
  const discount = calculateDiscount(subtotal, coupon);
  return { valid: true, reason: '', coupon, discount };
}

function debounce(fn, delay = 250) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function showToast(message, variant = 'info') {
  const stack = document.querySelector('.toast-stack') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toast-stack' }));
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toast.dataset.variant = variant;
  stack.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => toast.remove(), 300);
  }, 2200);
}

window.formatCurrency = formatCurrency;
window.roundMoney = roundMoney;
window.formatDate = formatDate;
window.generateId = generateId;
window.generateCustomerId = generateCustomerId;
window.generateOrderId = generateOrderId;
window.awardLoyaltyForOrder = awardLoyaltyForOrder;
window.calculateSubtotal = calculateSubtotal;
window.calculateDiscount = calculateDiscount;
window.calculateTax = calculateTax;
window.calculateGrandTotal = calculateGrandTotal;
window.applyCouponToOrder = applyCouponToOrder;
window.isCouponCurrentlyAvailable = isCouponCurrentlyAvailable;
window.showToast = showToast;
