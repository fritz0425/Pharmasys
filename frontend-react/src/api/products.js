import api from './axios';

export { api };

const toApiPayload = (product) => ({
  barcode: product.barcode,
  name: product.name,
  category: product.category,
  price: Number(product.price),
  stock: Number(product.stock),
  expirationDate: product.expirationDate
});

export async function fetchProducts() {
  const response = await api.get('/products');
  return response.data?.data || [];
}

export async function fetchProductsByStatus(status = 'active') {
  const response = await api.get(`/products?status=${encodeURIComponent(status)}`);
  return response.data?.data || [];
}

export async function createProduct(product) {
  const response = await api.post('/products', toApiPayload(product));
  return response.data?.data;
}

export async function updateProduct(id, product) {
  const payload = toApiPayload(product);
  delete payload.stock;
  const response = await api.put(`/products/${id}`, payload);
  return response.data;
}

export async function deleteProduct(id) {
  const response = await api.delete(`/products/${id}`);
  return response.data;
}

export async function restoreProduct(id) {
  const response = await api.post(`/products/${id}/restore`);
  return response.data;
}

export async function createStockMovement(data) {
  const response = await api.post('/stock-movements', data);
  return response.data;
}

export async function fetchStockMovements(productId) {
  if (productId) {
    const response = await api.get(`/stock-movements/product/${productId}`);
    return response.data?.data || [];
  }
  const response = await api.get('/stock-movements');
  return response.data?.data || [];
}

export async function fetchProductSalesHistory(productId) {
  const response = await api.get(`/products/${productId}/sales-history`);
  return response.data?.data || [];
}

export async function getProductBatches(productId) {
  const response = await api.get(`/products/${productId}/batches`);
  return response.data?.data || [];
}

export async function getExpiringBatches() {
  const response = await api.get('/batches/expiring');
  return response.data?.data || [];
}

export async function getExpirationAlerts() {
  const response = await api.get('/alerts/expiration');
  return response.data?.data || [];
}

export async function resolveExpirationAlert(alertId) {
  const response = await api.patch(`/alerts/expiration/${alertId}/resolve`);
  return response.data?.data;
}

export async function createProductBatch(data) {
  const response = await api.post('/batches', data);
  return response.data?.data;
}

export async function runExpirationCheck() {
  const response = await api.post('/expiration-check');
  return response.data?.data;
}

