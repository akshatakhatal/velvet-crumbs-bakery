const test = require('node:test');
const assert = require('node:assert/strict');

const baseUrl = process.env.TEST_API_URL || 'http://localhost:3000';

test('health endpoint responds successfully', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('public products endpoint returns bakery products', async () => {
  const response = await fetch(`${baseUrl}/api/products`);
  assert.equal(response.status, 200);
  const products = await response.json();
  assert.ok(Array.isArray(products));
  assert.ok(products.length > 0);
});

test('admin dashboard rejects an unauthenticated request', async () => {
  const response = await fetch(`${baseUrl}/api/admin/dashboard`);
  assert.equal(response.status, 403);
});
