import api from './axios';

export const fetchSecurityLogs = async (params = {}) => {
  const response = await api.get('/auth/logs', { params });
  return response.data.data.logs;
};
