import api from './axios';

export async function fetchUsers() {
  const response = await api.get('/users');
  return response.data?.data;
}

export async function updateUserRole(userId, role) {
  const response = await api.put(`/users/${userId}/role`, { role });
  return response.data?.data;
}

export async function toggleUserStatus(userId, isActive) {
  const response = await api.put(`/users/${userId}/status`, { isActive });
  return response.data?.data;
}
