document.addEventListener('DOMContentLoaded', () => {
  window.bakeryApi.request('/api/admin/me')
    .then(() => { window.location.replace('admin.html'); })
    .catch(() => {});

  const form = document.getElementById('adminLoginForm');
  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    window.bakeryApi.request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email: String(formData.get('email')), password: String(formData.get('password')) })
    }).then(() => {
      const requestedPage = new URLSearchParams(window.location.search).get('next') || 'admin.html';
      const safePage = /^admin(?:-[a-z-]+)?\.html$/.test(requestedPage) ? requestedPage : 'admin.html';
      window.location.href = safePage;
    }).catch(error => showToast(error.message, 'error'));
  });
});
