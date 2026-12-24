const STORAGE_KEYS = {
  users: 'bakery_users',
  currentUser: 'bakery_currentUser',
  adminSession: 'bakery_adminSession',
  products: 'bakery_products',
  categories: 'bakery_categories',
  cart: 'bakery_cart',
  appliedCoupon: 'bakery_appliedCoupon',
  orders: 'bakery_orders',
  reviews: 'bakery_reviews',
  coupons: 'bakery_coupons',
  customers: 'bakery_customers',
  invoices: 'bakery_invoices',
  customCakeRequests: 'bakery_customCakeRequests',
  settings: 'bakery_settings',
  newsletterSubscribers: 'bakery_newsletterSubscribers'
};

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getData(key, fallback) {
  return safeParse(localStorage.getItem(key), fallback);
}

function removeData(key) {
  localStorage.removeItem(key);
}

function updateData(key, updater) {
  const current = getData(key, []);
  const next = typeof updater === 'function' ? updater(current) : updater;
  saveData(key, next);
  return next;
}

function clearData() {
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
}

function seedStorage() {
  Object.entries(STORAGE_KEYS).forEach(([name, key]) => {
    if (!localStorage.getItem(key)) {
      const source = window.__DEMO_DATA__?.[name];
      if (source !== undefined) {
        saveData(key, source);
      }
    }
  });

  const homepageCatalogVersion = 'bakery_home_bestseller_catalog_v1';
  if (!localStorage.getItem(homepageCatalogVersion)) {
    const products = getData(STORAGE_KEYS.products, []);
    const curated = (window.__DEMO_DATA__?.products || []).filter(product => product.homeBestseller);
    curated.forEach((product) => {
      const savedProduct = products.find(item => item.id === product.id);
      if (savedProduct) savedProduct.homeBestseller = true;
      else products.push(product);
    });
    saveData(STORAGE_KEYS.products, products);
    localStorage.setItem(homepageCatalogVersion, '1');
  }

  const categoriesKey = STORAGE_KEYS.categories;
  const categories = getData(categoriesKey, []);
  const cookies = categories.find(category => category.name === 'Cookies');
  const defaultCookies = window.__DEMO_DATA__?.categories?.find(category => category.name === 'Cookies');
  const previousCookiesImage = 'https://images.unsplash.com/photo-1499636136210-6d4eea5d0f0d?auto=format&fit=crop&w=900&q=80';
  if (cookies?.image === previousCookiesImage && defaultCookies?.image) {
    cookies.image = defaultCookies.image;
    saveData(categoriesKey, categories);
  }

  const imageReplacements = new Map([
    ['https://images.unsplash.com/photo-1555547661-6b7270f7c8f0?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=900&q=80'],
    ['https://images.unsplash.com/photo-1499636136210-6d4eea5d0f0d?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1558326567-98ae2405596b?auto=format&fit=crop&w=900&q=80'],
    ['https://images.unsplash.com/photo-1470165511815-6f9c9d9b2d9e?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=900&q=80'],
    ['https://images.unsplash.com/photo-1600180758890-6d5c2a5d5d86?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=80'],
    ['https://images.unsplash.com/photo-1533134242443-d6dbc4f8d6f9?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1542826438-bd32f43d626f?auto=format&fit=crop&w=900&q=80'],
    ['https://images.unsplash.com/photo-1509365465985-5f5f2e3904b6?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1585190775852-3e6bb2b80184?auto=format&fit=crop&w=900&q=80']
  ]);
  const savedProducts = getData(STORAGE_KEYS.products, []);
  let productsChanged = false;
  savedProducts.forEach((product) => {
    if (!Array.isArray(product.images)) return;
    const updatedImages = product.images.map(image => imageReplacements.get(image) || image);
    if (updatedImages.some((image, index) => image !== product.images[index])) {
      product.images = updatedImages;
      productsChanged = true;
    }
  });
  if (productsChanged) saveData(STORAGE_KEYS.products, savedProducts);

  const savedCategories = getData(categoriesKey, []);
  let categoriesChanged = false;
  savedCategories.forEach((category) => {
    const image = imageReplacements.get(category.image);
    if (image) {
      category.image = image;
      categoriesChanged = true;
    }
  });
  if (categoriesChanged) saveData(categoriesKey, savedCategories);

  const customersKey = STORAGE_KEYS.customers;
  const customers = getData(customersKey, []);
  const usedCustomerIds = new Set(customers.map(customer => customer.customerId).filter(Boolean));
  let nextCustomerNumber = Math.max(10001, ...Array.from(usedCustomerIds).map(id => Number(String(id).match(/(\d+)$/)?.[1] || 0) + 1));
  let customersChanged = false;
  customers.forEach((customer) => {
    if (!customer.customerId) {
      customer.customerId = `BKY-CUS-${String(nextCustomerNumber).padStart(5, '0')}`;
      usedCustomerIds.add(customer.customerId);
      nextCustomerNumber += 1;
      customersChanged = true;
    }
    if (customer.loyaltyPoints === undefined) {
      customer.loyaltyPoints = 0;
      customersChanged = true;
    }
  });

  const users = getData(STORAGE_KEYS.users, []);
  users.forEach((user) => {
    let customer = customers.find(item => item.email?.toLowerCase() === user.email?.toLowerCase());
    if (!customer) {
      const customerId = user.customerId || `BKY-CUS-${String(nextCustomerNumber).padStart(5, '0')}`;
      customer = {
        id: generateId('cust'),
        customerId,
        name: user.name || 'Bakery customer',
        email: user.email,
        phone: user.phone || '',
        createdAt: user.createdAt || new Date().toISOString(),
        status: 'active',
        loyaltyPoints: Number(user.loyaltyPoints || 0)
      };
      customers.push(customer);
      usedCustomerIds.add(customerId);
      nextCustomerNumber += 1;
      customersChanged = true;
    }
    if (!user.customerId) {
      user.customerId = customer.customerId;
      customersChanged = true;
    }
  });
  if (customersChanged) {
    saveData(customersKey, customers);
    saveData(STORAGE_KEYS.users, users);
  }

  const customersByEmail = new Map(customers.map(customer => [customer.email?.toLowerCase(), customer]));
  const ordersKey = STORAGE_KEYS.orders;
  const orders = getData(ordersKey, []);
  let ordersChanged = false;
  let usersChanged = false;
  const legacyOrders = orders.filter(order => /^ORD-\d+$/i.test(String(order.id || '')));
  if (legacyOrders.length) {
    const highestId = orders.reduce((highest, order) => {
      const match = /^BKY-ORD-(\d+)$/i.exec(String(order.id || ''));
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 20580);
    let nextOrderNumber = Math.max(20581, Number(localStorage.getItem('bakery_order_sequence')) || 20581, highestId + 1);
    const replacements = new Map();
    legacyOrders.forEach((order) => {
      const previousId = order.id;
      order.id = `BKY-ORD-${String(nextOrderNumber).padStart(5, '0')}`;
      replacements.set(previousId, order.id);
      nextOrderNumber += 1;
    });
    const invoices = getData(STORAGE_KEYS.invoices, []);
    let invoicesChanged = false;
    invoices.forEach((invoice) => {
      const replacement = replacements.get(invoice.orderId);
      if (replacement) {
        invoice.orderId = replacement;
        invoicesChanged = true;
      }
    });
    if (invoicesChanged) saveData(STORAGE_KEYS.invoices, invoices);
    localStorage.setItem('bakery_order_sequence', String(nextOrderNumber));
    ordersChanged = true;
  }
  const orderStatuses = {
    PENDING: 'ORDER PLACED',
    CONFIRMED: 'ORDER PLACED',
    PREPARING: 'PREPARING',
    READY: 'READY FOR PICKUP',
    'OUT FOR DELIVERY': 'READY FOR PICKUP',
    DELIVERED: 'COMPLETED',
    CANCELLED: 'CANCELLED'
  };
  orders.forEach((order) => {
    const customer = customersByEmail.get(order.customerEmail?.toLowerCase());
    if (!order.customerId && customer) {
      order.customerId = customer.customerId;
      ordersChanged = true;
    }
    if (!order.pickupDate && order.deliveryDate) {
      order.pickupDate = order.deliveryDate;
      order.pickupTime = order.deliveryTime || '';
      ordersChanged = true;
    }
    const paymentStatus = String(order.paymentStatus || '').toUpperCase() === 'PAID' ? 'PAID' : 'UNPAID';
    const orderStatus = orderStatuses[String(order.orderStatus || '').toUpperCase()] || String(order.orderStatus || 'ORDER PLACED').toUpperCase();
    if (order.paymentStatus !== paymentStatus || order.orderStatus !== orderStatus || order.paymentMethod !== 'PAY AT COUNTER') {
      order.paymentStatus = paymentStatus;
      order.orderStatus = orderStatus;
      order.paymentMethod = 'PAY AT COUNTER';
      ordersChanged = true;
    }
  });
  orders.forEach((order) => {
    const notPreviouslyAwarded = order.loyaltyPointsAwarded === undefined;
    awardLoyaltyForOrder(order, customers, users);
    if (notPreviouslyAwarded && order.loyaltyPointsAwarded !== undefined) {
      usersChanged = true;
      customersChanged = true;
      ordersChanged = true;
    }
  });
  if (customersChanged) saveData(customersKey, customers);
  if (usersChanged) saveData(STORAGE_KEYS.users, users);
  if (ordersChanged) saveData(ordersKey, orders);

  const currentUser = getData(STORAGE_KEYS.currentUser, null);
  if (currentUser && !currentUser.customerId) {
    const user = users.find(item => item.email?.toLowerCase() === currentUser.email?.toLowerCase());
    if (user) saveData(STORAGE_KEYS.currentUser, { ...currentUser, customerId: user.customerId });
  }
}

window.STORAGE_KEYS = STORAGE_KEYS;
window.storage = { saveData, getData, removeData, updateData, clearData, seedStorage };
