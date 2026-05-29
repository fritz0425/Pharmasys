import api from './axios';

export async function createTransaction(payload) {
  const response = await api.post('/transactions', payload);
  return response.data?.data;
}

export async function fetchTransactions() {
  const response = await api.get('/transactions');
  return response.data?.data?.transactions || [];
}

export async function fetchSalesTrends(range = 'daily') {
  const response = await api.get(`/analytics/sales?range=${encodeURIComponent(range)}`);
  return response.data?.data;
}
