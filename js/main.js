document.addEventListener('DOMContentLoaded', () => {
  seedStorage();
  applyBakeryDetails();
  initNavbar();
  initAnimations();
  initGlobalSearch();
  initHomePage();
  initCartCounters();
  initForms();
});

function applyBakeryDetails() {
  const settings = getData(STORAGE_KEYS.settings, window.__DEMO_DATA__?.settings || {});
  const bakeryName = settings.bakeryName || 'Velvet Crumb Bakery';
  document.querySelectorAll('.brand-text, [data-bakery-name]').forEach((element) => {
    element.textContent = bakeryName.replace(/\s+Bakery$/i, '');
  });
  document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
    if (settings.email) {
      link.href = `mailto:${settings.email}`;
      link.textContent = settings.email;
    }
  });
  document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    if (settings.phone) {
      link.href = `tel:${settings.phone.replace(/[^\d+]/g, '')}`;
      link.textContent = settings.phone;
    }
  });
  document.querySelectorAll('[data-bakery-email]').forEach(element => {
    element.textContent = settings.email || '';
  });
  document.querySelectorAll('[data-bakery-phone]').forEach(element => {
    element.textContent = settings.phone || '';
  });
  document.querySelectorAll('[data-bakery-address]').forEach(element => {
    element.textContent = settings.address || '';
  });
  document.querySelectorAll('[data-bakery-hours]').forEach(element => {
    element.textContent = settings.openingHours || '';
  });
  document.querySelectorAll('[data-pickup-location-note]').forEach(element => {
    element.textContent = `Pickup is available ${settings.openingHours || 'during bakery opening hours'}. We’ll have your order packed and ready at ${settings.address || bakeryName}.`;
  });

  if (settings.bakeryName) {
    document.title = document.title.replace(/Velvet Crumb(?: Bakery)?/g, bakeryName.replace(/\s+Bakery$/i, ''));
  }
}

function initNavbar() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const nav = header.querySelector('.nav-links');
  const actions = header.querySelector('.nav-actions');
  const drawer = header.querySelector('.mobile-drawer');
  if (nav) {
    const shopLink = nav.querySelector('a[href="menu.html"]');
    if (shopLink) shopLink.textContent = 'Shop';
    const categoryLink = nav.querySelector('a[href*="menu.html?category="]');
    if (categoryLink) categoryLink.textContent = 'Categories';
    else if (shopLink) {
      const link = document.createElement('a');
      link.href = 'menu.html?category=Cakes';
      link.textContent = 'Categories';
      nav.insertBefore(link, shopLink.nextSibling);
    }
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    nav.querySelectorAll('a').forEach((link) => {
      const targetPage = new URL(link.href, window.location.href).pathname.split('/').pop();
      const isCurrentPage = targetPage === currentPage || (currentPage === 'product.html' && targetPage === 'menu.html');
      link.classList.toggle('active', isCurrentPage);
      if (isCurrentPage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  if (actions && !actions.querySelector('.search-icon-link')) {
    const searchLink = document.createElement('a');
    searchLink.className = 'icon-button search-icon-link';
    if (header.querySelector('[data-global-search]')) searchLink.dataset.mobileOnly = 'true';
    searchLink.href = 'menu.html#searchInput';
    searchLink.setAttribute('aria-label', 'Search the menu');
    searchLink.title = 'Search the menu';
    searchLink.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.5 4.5"></path></svg>';
    actions.insertBefore(searchLink, actions.firstChild);
  }

  if (actions) {
    actions.querySelectorAll('a[href]').forEach((link) => {
      if (link.hasAttribute('aria-label')) return;
      const target = new URL(link.href, window.location.href).pathname.split('/').pop();
      const label = target === 'account.html' ? 'Account' : target === 'cart.html' ? 'Shopping cart' : '';
      if (label) {
        link.setAttribute('aria-label', label);
        link.title = label;
      }
    });
  }

  if (drawer) {
    const drawerLinks = [
      ['menu.html?category=Cakes', 'Categories'],
      ['my-orders.html', 'My orders'],
      ['account.html', 'Account'],
      ['cart.html', 'Cart']
    ];
    drawerLinks.forEach(([href, label]) => {
      if (drawer.querySelector(`a[href="${href}"]`) || (label === 'Categories' && drawer.querySelector('a[href*="menu.html?category="]'))) return;
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      drawer.appendChild(link);
    });
  }

  const onScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 30);
  };
  onScroll();
  window.addEventListener('scroll', onScroll);

  const toggle = document.querySelector('.nav-toggle');
  const backdrop = document.querySelector('.backdrop');

  if (toggle && drawer && backdrop) {
    const closeDrawer = () => {
      drawer.classList.remove('open');
      backdrop.classList.remove('show');
      toggle.setAttribute('aria-expanded', 'false');
    };
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const isOpen = drawer.classList.toggle('open');
      backdrop.classList.toggle('show', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
    backdrop.addEventListener('click', closeDrawer);
    drawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeDrawer));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeDrawer();
    });
  }
}

function initAnimations() {
  const targets = document.querySelectorAll('.fade-in, .slide-up, .slide-left, .scale-in');
  if (!('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  targets.forEach((el) => {
    if (el.dataset.animationObserved) return;
    el.dataset.animationObserved = 'true';
    observer.observe(el);
  });
}

function initCartCounters() {
  const cart = getData(STORAGE_KEYS.cart, []);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  });
}

function initGlobalSearch() {
  const searchInput = document.querySelector('[data-global-search]');
  if (!searchInput) return;
  const debounced = debounce(() => {
    const term = searchInput.value.trim().toLowerCase();
    const products = getData(STORAGE_KEYS.products, []);
    const hits = products.filter(product => {
      const text = `${product.name} ${product.category} ${product.description} ${(product.ingredients || []).join(' ')}`.toLowerCase();
      return text.includes(term);
    });
    const results = hits.slice(0, 5);
    const list = document.querySelector('[data-search-results]');
    if (!list) return;
    list.innerHTML = results.length ? results.map(product => `
      <a href="product.html?id=${encodeURIComponent(product.id)}" class="search-result-item">
        <span>${escapeHtml(product.name)}</span>
        <small>${escapeHtml(product.category)}</small>
      </a>
    `).join('') : '<div class="search-result-empty">No sweet matches found 🍰</div>';
  }, 180);
  searchInput.addEventListener('input', debounced);
}

function initHomePage() {
  if (!document.body.dataset.page || document.body.dataset.page !== 'home') return;

  initStorefrontCustomizer();

  const featuredSection = document.querySelector('[data-featured-products]');
  if (featuredSection) featuredSection.innerHTML = '<p class="text-muted">Loading fresh bakes…</p>';

  const bestSellers = document.querySelector('[data-best-sellers]');
  if (bestSellers) bestSellers.innerHTML = '<p class="text-muted">Loading bestsellers…</p>';

  window.bakeryApi?.products().then((products) => {
    if (featuredSection) {
      const featured = products.filter(product => product.homeBestseller).slice(0, 3);
      renderHomeBestsellerCards(featuredSection, featured);
    }
    if (bestSellers) {
      const best = products.filter(product => product.bestSeller).slice(0, 4);
      renderHomeBestsellerCards(bestSellers, best);
    }
    bindProductCardActions();
    initAnimations();
  }).catch((error) => {
    if (featuredSection) featuredSection.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
    if (bestSellers) bestSellers.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
  });
  initAnimations();

  const homeOffers = document.querySelector('[data-home-offers]');
  if (homeOffers) {
    homeOffers.innerHTML = '<p class="home-offers-empty">Loading offers…</p>';
    window.bakeryApi?.coupons().then((offers) => {
      homeOffers.innerHTML = offers.length ? offers.slice(0, 3).map(coupon => `
        <article class="home-offer-card">
          <p class="label">${coupon.type === 'fixed' ? `${formatCurrency(coupon.value)} off` : `${Number(coupon.value)}% off`}</p>
          <h3>${escapeHtml(coupon.description || 'A little something sweet')}</h3>
          <p>Use <strong>${escapeHtml(coupon.code)}</strong> on orders over ${formatCurrency(coupon.minOrder || 0)}.</p>
          <a class="btn btn-secondary btn-sm" href="menu.html">Shop the menu</a>
        </article>
      `).join('') : '<p class="home-offers-empty">No active offers today. Fresh bakes are waiting in the shop.</p>';
    }).catch(() => {
      homeOffers.innerHTML = '<p class="home-offers-empty">Offers could not be loaded right now.</p>';
    });
  }

  const categorySection = document.querySelector('[data-home-categories]');
  if (categorySection) {
    categorySection.innerHTML = '<p class="text-muted">Loading categories…</p>';
    Promise.all([window.bakeryApi.categories(), window.bakeryApi.products()])
      .then(([categories, products]) => {
        const preferred = ['Cakes', 'Pastries', 'Cupcakes', 'Cookies', 'Breads', 'Cheesecakes'];
        const ordered = [...preferred.map(name => categories.find(category => category.name === name)).filter(Boolean),
          ...categories.filter(category => !preferred.includes(category.name))];
        categorySection.innerHTML = ordered.map(category => `
          <a href="menu.html?category=${encodeURIComponent(category.name)}" class="category-card">
            <img src="${escapeHtml(category.image || products.find(product => product.category === category.name)?.images?.[0] || '')}" alt="${escapeHtml(category.name)}" loading="lazy" decoding="async">
            <h3>${escapeHtml(category.name)}</h3>
          </a>
        `).join('');
      })
      .catch(() => { categorySection.innerHTML = '<p class="empty-state">Categories could not be loaded right now.</p>'; });
  }

  const homeReviews = document.querySelector('[data-home-reviews]');
  if (homeReviews) {
    homeReviews.innerHTML = '<p class="text-muted">Loading customer stories…</p>';
    window.bakeryApi?.reviews().then((reviews) => {
      homeReviews.innerHTML = reviews.slice(0, 3).length ? reviews.slice(0, 3).map((review) => {
        const customer = escapeHtml(review.customerName || 'A bakery guest');
        const reviewText = escapeHtml(review.review || 'A lovely bakery treat.');
        const rating = Math.min(5, Math.max(0, Number(review.rating || 5)));
        return `
          <article class="review-card card">
            <div class="review-header">
              <div class="reviewer-meta">
                <div class="avatar" aria-hidden="true">${customer.charAt(0).toUpperCase()}</div>
                <div><strong>${customer}</strong><div class="small text-muted">Velvet Crumb favourite</div></div>
              </div>
              <div class="product-rating" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
            </div>
            <p>“${reviewText}”</p>
          </article>
        `;
      }).join('') : '<p class="empty-state">Our first customer stories are on their way.</p>';
    }).catch(() => { homeReviews.innerHTML = '<p class="empty-state">Customer stories could not be loaded right now.</p>'; });
  }

  const customForm = document.querySelector('#customCakeRequestForm');
  if (customForm) {
    customForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const formData = new FormData(customForm);
      window.bakeryApi.request('/api/custom-cake-requests', {
        method: 'POST',
        body: JSON.stringify({
          customer: formData.get('name'),
          phone: formData.get('phone'),
          email: formData.get('email'),
          cakeType: formData.get('cakeType'),
          flavor: formData.get('flavor'),
          size: formData.get('size'),
          theme: formData.get('theme'),
          message: formData.get('message'),
          preferredDate: formData.get('preferredDate')
        })
      }).then(() => {
        customForm.reset();
        showToast('Your custom cake request was saved.');
      }).catch(error => showToast(error.message, 'error'));
    });
  }

  const newsletterForm = document.querySelector('#newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const email = newsletterForm.querySelector('input[type="email"]').value.trim();
      if (!email) return;
      window.bakeryApi.request('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email })
      }).then(() => {
        newsletterForm.reset();
        showToast('Thank you — your email has been saved.');
      }).catch(error => showToast(error.message, 'error'));
    });
  }

  bindProductCardActions();
}

function renderHomeBestsellerCards(container, products) {
  const template = document.getElementById('homeBestsellerCardTemplate');
  if (!template || !template.content.firstElementChild) {
    container.innerHTML = products.map(productCardHTML).join('');
    return;
  }

  const cards = document.createDocumentFragment();
  products.forEach((product) => {
    const card = template.content.firstElementChild.cloneNode(true);
    const image = card.querySelector('[data-home-product-image]');
    const unavailable = !product.availability || Number(product.stock) <= 0;
    const detailsUrl = `product.html?id=${encodeURIComponent(product.id)}`;

    image.src = product.images?.[0] || '';
    image.alt = product.name;
    card.querySelectorAll('[data-home-product-details]').forEach((link) => {
      link.href = detailsUrl;
    });
    card.querySelector('[data-home-product-name]').textContent = product.name;
    card.querySelector('[data-home-product-category]').textContent = product.category || '';
    card.querySelector('[data-home-product-description]').textContent = product.description || '';
    card.querySelector('[data-home-product-price]').textContent = formatCurrency(product.price);

    const badge = card.querySelector('[data-home-product-badge]');
    badge.textContent = product.discount ? `${product.discount}% OFF` : 'Baked fresh';
    badge.classList.toggle('badge-primary', Boolean(product.discount));
    badge.classList.toggle('badge-muted', !product.discount);

    const oldPrice = card.querySelector('[data-home-product-old-price]');
    if (product.discount) {
      oldPrice.textContent = formatCurrency(product.price * 100 / (100 - product.discount));
      oldPrice.hidden = false;
    }

    const stock = card.querySelector('[data-home-product-stock]');
    stock.textContent = unavailable ? 'Sold out' : Number(product.stock) <= 10 ? 'Limited batch' : 'Available today';
    stock.classList.add(unavailable ? 'stock-out' : Number(product.stock) <= 10 ? 'stock-low' : 'stock-in');

    card.querySelector('[data-home-product-rating-value]').textContent = Number(product.rating || 0).toFixed(1);
    card.querySelector('[data-home-product-review-count]').textContent = `(${Number(product.reviewCount || 0)} reviews)`;
    card.querySelector('[data-home-product-rating]').setAttribute('aria-label', `${Number(product.rating || 0)} out of 5 stars`);

    card.querySelectorAll('[data-home-add-cart]').forEach((button) => {
      button.dataset.productId = product.id;
      button.setAttribute('aria-label', `Add ${product.name} to cart`);
      button.disabled = unavailable;
    });
    const quickView = card.querySelector('[data-home-quick-view]');
    quickView.dataset.productId = product.id;
    quickView.setAttribute('aria-label', `Quick view ${product.name}`);

    cards.appendChild(card);
  });

  container.innerHTML = '';
  container.appendChild(cards);
}

function initStorefrontCustomizer() {
  const panel = document.querySelector('#storefrontCustomizer');
  const trigger = document.querySelector('[data-customizer-open]');
  if (!panel || !trigger) return;

  const storageKey = 'bakery_homepage_customization';
  const defaultSettings = { layout: 'editorial', accent: '#8b4a3a', images: {} };
  const allowedLayouts = ['editorial', 'cozy', 'gallery'];
  const originalImages = {};
  document.querySelectorAll('[data-home-image]').forEach((image) => {
    originalImages[image.dataset.homeImage] = image.src;
  });

  let settings = getData(storageKey, defaultSettings);
  if (!settings || typeof settings !== 'object') settings = defaultSettings;
  settings = {
    ...defaultSettings,
    ...settings,
    layout: allowedLayouts.includes(settings.layout) ? settings.layout : defaultSettings.layout,
    accent: /^#[\da-f]{6}$/i.test(settings.accent || '') ? settings.accent : defaultSettings.accent,
    images: settings.images && typeof settings.images === 'object' ? settings.images : {}
  };

  const layoutInput = panel.querySelector('#homeLayout');
  const accentInput = panel.querySelector('#homeAccent');
  const status = panel.querySelector('[data-customizer-status]');

  function applySettings() {
    document.body.classList.remove('home-layout-editorial', 'home-layout-cozy', 'home-layout-gallery');
    document.body.classList.add(`home-layout-${settings.layout}`);
    document.body.style.setProperty('--home-accent', settings.accent);
    document.querySelectorAll('[data-home-image]').forEach((image) => {
      const key = image.dataset.homeImage;
      image.src = settings.images[key] || originalImages[key];
    });
    layoutInput.value = settings.layout;
    accentInput.value = settings.accent;
  }

  function saveSettings(nextSettings) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextSettings));
      settings = nextSettings;
      applySettings();
      status.textContent = 'Saved in this browser';
      return true;
    } catch (error) {
      status.textContent = 'Could not save. Try a smaller image.';
      showToast('Could not save your storefront changes. Try a smaller image or clear some browser storage.', 'error');
      return false;
    }
  }

  function setPanelOpen(isOpen) {
    panel.classList.toggle('open', isOpen);
    panel.setAttribute('aria-hidden', String(!isOpen));
    trigger.setAttribute('aria-expanded', String(isOpen));
    document.querySelector('.customizer-backdrop').classList.toggle('show', isOpen);
    document.body.classList.toggle('customizer-open', isOpen);
    if (isOpen) panel.querySelector('select').focus();
    else trigger.focus();
  }

  async function compressImage(file) {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
    const objectUrl = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => {
        const loadedImage = new Image();
        loadedImage.onload = () => resolve(loadedImage);
        loadedImage.onerror = () => reject(new Error('This image could not be opened.'));
        loadedImage.src = objectUrl;
      });
      const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.78);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  applySettings();
  trigger.addEventListener('click', () => setPanelOpen(true));
  panel.querySelectorAll('[data-customizer-close]').forEach((button) => {
    button.addEventListener('click', () => setPanelOpen(false));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.classList.contains('open')) setPanelOpen(false);
  });
  layoutInput.addEventListener('change', () => {
    saveSettings({ ...settings, layout: layoutInput.value });
  });
  accentInput.addEventListener('input', () => {
    saveSettings({ ...settings, accent: accentInput.value });
  });
  panel.querySelectorAll('[data-image-upload]').forEach((input) => {
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const label = input.parentElement.querySelector('span');
      try {
        const image = await compressImage(file);
        if (saveSettings({ ...settings, images: { ...settings.images, [input.dataset.imageUpload]: image } })) {
          label.textContent = `Added: ${file.name}`;
        }
      } catch (error) {
        showToast(error.message || 'Could not add this image.', 'error');
      }
    });
  });
  panel.querySelector('[data-customizer-reset]').addEventListener('click', () => {
    try {
      localStorage.removeItem(storageKey);
      settings = { ...defaultSettings, images: {} };
      applySettings();
      panel.querySelectorAll('[data-image-upload] + span').forEach((label) => {
        label.textContent = 'Choose an image…';
      });
      status.textContent = 'Appearance reset';
    } catch (error) {
      showToast('Could not reset your storefront appearance.', 'error');
    }
  });
}

function initForms() {
  const login = document.querySelector('#loginForm');
  if (login) {
    login.addEventListener('submit', (event) => {
      event.preventDefault();
      const email = login.querySelector('[name="email"]').value.trim();
      const password = login.querySelector('[name="password"]').value.trim();
      window.bakeryApi.request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }).then(() => {
        window.location.href = 'account.html';
      }).catch(error => showToast(error.message, 'error'));
    });
  }

  document.querySelectorAll('[data-auth-toggle]').forEach((authToggle) => {
    authToggle.addEventListener('click', () => {
      const target = authToggle.dataset.authToggle;
      const authPanel = document.querySelector(target);
      if (authPanel) {
        document.querySelectorAll('.auth-panel').forEach(panel => panel.classList.remove('active'));
        document.querySelectorAll('.auth-tab').forEach(tab => tab.classList.toggle('active', tab === authToggle));
        authPanel.classList.add('active');
      }
    });
  });

  document.querySelectorAll('[data-password-toggle]').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const input = document.getElementById(toggle.getAttribute('aria-controls'));
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      toggle.textContent = reveal ? 'Hide' : 'Show';
      toggle.setAttribute('aria-label', `${reveal ? 'Hide' : 'Show'} password`);
      toggle.setAttribute('aria-pressed', String(reveal));
    });
  });

  const contactForm = document.querySelector('#contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      const formData = new FormData(contactForm);
      const subject = `Bakery enquiry from ${formData.get('name')}`;
      const body = `${formData.get('message')}\n\nFrom: ${formData.get('name')}\nEmail: ${formData.get('email')}`;
      const settings = getData(STORAGE_KEYS.settings, window.__DEMO_DATA__?.settings || {});
      const recipient = settings.email || 'hello@velvetcrumb.in';
      window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
  }

  const register = document.querySelector('#registerForm');
  if (register) {
    register.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = register.querySelector('[name="name"]').value.trim();
      const email = register.querySelector('[name="email"]').value.trim();
      const phone = register.querySelector('[name="phone"]').value.trim();
      const password = register.querySelector('[name="password"]').value.trim();
      const confirmPassword = register.querySelector('[name="confirmPassword"]').value.trim();
      if (!name || !email || !password || password.length < 8 || password !== confirmPassword) {
        showToast('Please check the form details', 'error');
        return;
      }
      window.bakeryApi.request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password, confirmPassword })
      }).then(() => {
        window.location.href = 'account.html';
      }).catch(error => showToast(error.message, 'error'));
    });
  }
}

function productCardHTML(product) {
  const image = product.images?.[0] || '';
  const unavailable = !product.availability || Number(product.stock) <= 0;
  const stockLabel = unavailable ? 'Sold out' : product.stock <= 10 ? 'Limited batch' : 'Available today';
  return `
    <article class="product-card fade-in">
      <div class="product-media">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async">
        <div class="product-badges">
          <span class="badge ${product.discount ? 'badge-primary' : 'badge-muted'}">${product.discount ? `${product.discount}% OFF` : 'Baked fresh'}</span>
          ${product.bestSeller ? '<span class="badge badge-warning">Best seller</span>' : ''}
        </div>
        <div class="product-actions">
          <button class="icon-action quick-view-btn" data-product-id="${escapeHtml(product.id)}" aria-label="Quick view ${escapeHtml(product.name)}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"></path><circle cx="12" cy="12" r="2.5"></circle></svg></button>
          <button class="icon-action add-cart-btn" data-product-id="${escapeHtml(product.id)}" aria-label="Add ${escapeHtml(product.name)} to cart" ${unavailable ? 'disabled' : ''}>+</button>
        </div>
      </div>
      <div class="product-content">
        <div class="product-meta">
          <span>${escapeHtml(product.category)}</span>
          <span class="stock-status ${unavailable ? 'stock-out' : product.stock > 10 ? 'stock-in' : 'stock-low'}">${stockLabel}</span>
        </div>
        <h3 class="product-title">${escapeHtml(product.name)}</h3>
        <p class="product-summary">${escapeHtml(product.description || '')}</p>
        <div class="product-rating">
          <span>★</span>
          <span>${Number(product.rating || 0).toFixed(1)}</span>
          <span class="text-muted">(${Number(product.reviewCount || 0)} reviews)</span>
        </div>
        <div class="product-pricing">
          <span class="price">${formatCurrency(product.price)}</span>
          ${product.discount ? `<span class="old-price">${formatCurrency(product.price * 100 / (100 - product.discount))}</span>` : ''}
        </div>
        <div class="product-footer">
          <a href="product.html?id=${encodeURIComponent(product.id)}" class="btn btn-outline btn-sm">View details</a>
          <button class="btn btn-primary btn-sm add-cart-btn" data-product-id="${escapeHtml(product.id)}" ${unavailable ? 'disabled' : ''}>Add to Cart</button>
        </div>
      </div>
    </article>
  `;
}

function addToCart(productId, quantity = 1, options = {}) {
  const products = getData(STORAGE_KEYS.products, []);
  const product = getProductById(products, productId);
  const amount = Math.floor(Number(quantity));
  if (!product || !product.availability || Number(product.stock) <= 0 || !Number.isFinite(amount) || amount < 1) {
    showToast('This bake is not available right now.', 'error');
    return false;
  }

  const size = String(options.size || '');
  const cakeType = String(options.cakeType || '');
  const variantKey = size || cakeType ? `${productId}|${size}|${cakeType}` : productId;
  const cart = getData(STORAGE_KEYS.cart, []);
  const existing = cart.find(item => (item.variantKey || item.productId) === variantKey);
  const nextQuantity = Number(existing?.quantity || 0) + amount;
  if (nextQuantity > Number(product.stock)) {
    showToast(`Only ${product.stock} left in this batch.`, 'error');
    return false;
  }

  if (existing) {
    existing.quantity = nextQuantity;
    existing.customMessage = options.customMessage || existing.customMessage || '';
    existing.specialInstructions = options.specialInstructions || existing.specialInstructions || '';
  } else {
    cart.push({
      variantKey,
      productId,
      name: product.name,
      price: Number(product.price),
      quantity: amount,
      image: product.images?.[0] || '',
      category: product.category,
      size,
      cakeType,
      customMessage: options.customMessage || '',
      specialInstructions: options.specialInstructions || ''
    });
  }

  saveData(STORAGE_KEYS.cart, cart);
  initCartCounters();
  showToast(`${product.name} added to your bag.`);
  return true;
}

function bindProductCardActions() {
  document.querySelectorAll('.add-cart-btn, .quick-view-btn').forEach((button) => {
    if (button.dataset.actionBound === 'true') return;
    button.dataset.actionBound = 'true';
    button.addEventListener('click', () => {
      const { productId } = button.dataset;
      if (button.classList.contains('add-cart-btn')) addToCart(productId);
      else {
        const product = getProductById(getData(STORAGE_KEYS.products, []), productId);
        if (product) showQuickView(product);
      }
    });
  });
}

function showQuickView(product) {
  const modal = document.createElement('div');
  modal.className = 'modal show';
  modal.setAttribute('role', 'presentation');
  const oldPrice = product.discount ? formatCurrency(product.price * 100 / (100 - product.discount)) : '';
  modal.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="quickViewTitle">
      <div class="row-between">
        <h2 id="quickViewTitle">${escapeHtml(product.name)}</h2>
        <button class="btn btn-secondary btn-sm" type="button" data-close-modal>Close</button>
      </div>
      <div class="story-layout quick-view-layout" style="margin-top:1rem;">
        <div><img src="${escapeHtml(product.images?.[0] || '')}" alt="${escapeHtml(product.name)}" loading="lazy" /></div>
        <div>
          <p class="label">${escapeHtml(product.category)}</p>
          <div class="product-rating" aria-label="${Number(product.rating || 0)} out of 5 stars">★ ${Number(product.rating || 0).toFixed(1)} <span class="text-muted">(${Number(product.reviewCount || 0)} reviews)</span></div>
          <div class="detail-pricing" style="margin-top:0.5rem;">
            <span class="price">${formatCurrency(product.price)}</span>
            ${oldPrice ? `<span class="old-price">${oldPrice}</span>` : ''}
          </div>
          <p>${escapeHtml(product.description || '')}</p>
          <a class="btn btn-outline btn-sm" href="product.html?id=${encodeURIComponent(product.id)}">View details</a>
          <button class="btn btn-primary" type="button" data-quick-add data-product-id="${escapeHtml(product.id)}" ${product.stock <= 0 || !product.availability ? 'disabled' : ''}>Add to Cart</button>
        </div>
      </div>
    </div>
  `;
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    modal.remove();
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape') close();
  };
  document.body.appendChild(modal);
  modal.querySelector('[data-close-modal]').addEventListener('click', close);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });
  modal.querySelector('[data-quick-add]').addEventListener('click', () => {
    if (addToCart(product.id)) close();
  });
  document.addEventListener('keydown', onKeyDown);
}

window.productCardHTML = productCardHTML;
window.initCartCounters = initCartCounters;
window.initHomePage = initHomePage;
window.addToCart = addToCart;
window.bindProductCardActions = bindProductCardActions;
