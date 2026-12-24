document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('adminSettingsForm');
  const preview = document.getElementById('adminSettingsInfo');
  const status = document.getElementById('adminSettingsStatus');
  if (!form || !preview || !status) return;

  let currentSettings = null;

  function renderPreview(settings) {
    preview.innerHTML = `
      <div class="summary-row"><span>Bakery</span><strong>${escapeHtml(settings.bakeryName)}</strong></div>
      <div class="summary-row"><span>Contact</span><strong>${escapeHtml(settings.email)} · ${escapeHtml(settings.phone)}</strong></div>
      <div class="summary-row"><span>Address</span><strong>${escapeHtml(settings.address)}</strong></div>
      <div class="summary-row"><span>Opening hours</span><strong>${escapeHtml(settings.openingHours)}</strong></div>
      <div class="summary-row"><span>Checkout tax estimate</span><strong>${(Number(settings.taxRate || 0) * 100).toLocaleString('en-IN')}%</strong></div>
    `;
  }

  function fillForm(settings) {
    form.elements.bakeryName.value = settings.bakeryName || '';
    form.elements.email.value = settings.email || '';
    form.elements.phone.value = settings.phone || '';
    form.elements.address.value = settings.address || '';
    form.elements.openingHours.value = settings.openingHours || '';
    form.elements.taxRate.value = (Number(settings.taxRate ?? 0.05) * 100).toString();
  }

  window.bakeryApi.request('/api/admin/settings').then((settings) => {
    currentSettings = settings;
    fillForm(settings);
    renderPreview(settings);
  }).catch(error => showToast(error.message, 'error'));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const updatedSettings = {
      bakeryName: String(values.get('bakeryName')).trim(),
      email: String(values.get('email')).trim(),
      phone: String(values.get('phone')).trim(),
      address: String(values.get('address')).trim(),
      openingHours: String(values.get('openingHours')).trim(),
      taxRate: Number(values.get('taxRate')) / 100
    };
    window.bakeryApi.request('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(updatedSettings) })
      .then((settings) => {
        currentSettings = settings;
        fillForm(settings);
        renderPreview(settings);
        status.textContent = 'Settings saved to the database.';
        showToast('Bakery settings saved.');
      })
      .catch(error => showToast(error.message, 'error'));
  });
});
