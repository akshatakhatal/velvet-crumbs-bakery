async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    },
    credentials: 'same-origin'
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) throw new Error(data?.error || 'The server could not complete this request.');
  return data;
}

window.bakeryApi = {
  request: apiRequest,
  products: () => apiRequest('/api/products'),
  product: id => apiRequest(`/api/products/${encodeURIComponent(id)}`),
  categories: () => apiRequest('/api/categories'),
  coupons: () => apiRequest('/api/coupons'),
  settings: () => apiRequest('/api/settings'),
  reviews: productId => apiRequest(`/api/reviews${productId ? `?productId=${encodeURIComponent(productId)}` : ''}`)
};
