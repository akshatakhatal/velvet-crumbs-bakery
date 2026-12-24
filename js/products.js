document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('menuProducts')) return;
  initMenuPage();
});

function initMenuPage() {
  const grid = document.getElementById('menuProducts');
  if (grid) grid.innerHTML = '<div class="empty-state"><h3>Loading the fresh menu…</h3></div>';
  Promise.all([window.bakeryApi.products(), window.bakeryApi.categories()])
    .then(([products, categories]) => {
      window.__MENU_PRODUCTS__ = products;
      const categoryFilters = document.querySelector('[data-category-filters]');
      if (categoryFilters) {
        const names = ['All', ...categories.map(category => category.name)];
        const requestedCategory = new URLSearchParams(window.location.search).get('category');
        const initialCategory = names.includes(requestedCategory) ? requestedCategory : 'All';
        categoryFilters.innerHTML = names.map((category) => `
          <button class="chip ${category === initialCategory ? 'active' : ''}" type="button" data-category="${escapeHtml(category)}" aria-pressed="${category === initialCategory}">${escapeHtml(category)}</button>
        `).join('');
        categoryFilters.querySelectorAll('.chip').forEach((button) => {
          button.addEventListener('click', () => {
            categoryFilters.querySelectorAll('.chip').forEach((item) => {
              item.classList.remove('active');
              item.setAttribute('aria-pressed', 'false');
            });
            button.classList.add('active');
            button.setAttribute('aria-pressed', 'true');
            renderProducts();
          });
        });
      }
      const searchInput = document.getElementById('searchInput');
      const priceFilter = document.getElementById('priceFilter');
      const ratingFilter = document.getElementById('ratingFilter');
      const typeFilter = document.getElementById('typeFilter');
      const availabilityFilter = document.getElementById('availabilityFilter');
      const sortFilter = document.getElementById('sortFilter');
      [searchInput, priceFilter, ratingFilter, typeFilter, availabilityFilter, sortFilter].forEach((input) => {
        if (input) {
          input.addEventListener('input', renderProducts);
          input.addEventListener('change', renderProducts);
        }
      });
      renderProducts();
    })
    .catch(error => {
      if (grid) grid.innerHTML = `<div class="empty-state"><h3>Menu unavailable</h3><p>${escapeHtml(error.message)}</p></div>`;
    });
}

function getMenuFilters() {
  const selectedCategory = document.querySelector('[data-category-filters] .chip.active')?.dataset.category || 'All';
  const searchTerm = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
  const priceValue = document.getElementById('priceFilter')?.value || '';
  const ratingValue = Number(document.getElementById('ratingFilter')?.value || 0);
  const typeValue = document.getElementById('typeFilter')?.value || '';
  const availabilityValue = document.getElementById('availabilityFilter')?.value || '';
  const sortValue = document.getElementById('sortFilter')?.value || 'featured';

  return { selectedCategory, searchTerm, priceValue, ratingValue, typeValue, availabilityValue, sortValue };
}

function renderProducts() {
  const products = window.__MENU_PRODUCTS__ || [];
  const { selectedCategory, searchTerm, priceValue, ratingValue, typeValue, availabilityValue, sortValue } = getMenuFilters();

  let filtered = products.filter((product) => {
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    const matchesSearch = !searchTerm || `${product.name} ${product.category} ${product.description} ${(product.ingredients || []).join(' ')}`.toLowerCase().includes(searchTerm);
    const matchesPrice = !priceValue || (
      priceValue === 'under-300' ? product.price < 300 :
      priceValue === '300-700' ? product.price >= 300 && product.price <= 700 :
      product.price > 700
    );
    const matchesRating = !ratingValue || product.rating >= ratingValue;
    const matchesType = !typeValue || product.type === typeValue;
    const matchesAvailability = !availabilityValue || (
      availabilityValue === 'available' ? product.availability !== false && product.stock > 0 :
      availabilityValue === 'low-stock' ? product.stock > 0 && product.stock <= 10 :
      product.availability === false || product.stock === 0
    );
    return matchesCategory && matchesSearch && matchesPrice && matchesRating && matchesType && matchesAvailability;
  });

  switch (sortValue) {
    case 'newest':
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); break;
    case 'price-low':
      filtered.sort((a, b) => a.price - b.price); break;
    case 'price-high':
      filtered.sort((a, b) => b.price - a.price); break;
    case 'rating':
      filtered.sort((a, b) => b.rating - a.rating); break;
    case 'popular':
      filtered.sort((a, b) => b.reviewCount - a.reviewCount); break;
    default:
      filtered.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestSeller) - Number(a.bestSeller));
  }

  const grid = document.getElementById('menuProducts');
  const resultCount = document.getElementById('menuResultsCount');
  if (!grid) return;
  if (resultCount) resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'bakery favourite' : 'bakery favourites'}`;
  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state"><h3>No sweet matches found 🍰</h3><p>Try a different category or search phrase.</p></div>';
    return;
  }
  grid.innerHTML = filtered.map(productCardHTML).join('');
  bindProductCardActions();
  initAnimations();
}

window.initMenuPage = initMenuPage;
