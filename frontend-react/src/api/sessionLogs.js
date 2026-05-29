import api from './axios';

export const fetchSessionLogs = async (params = {}) => {
  const response = await api.get('/sessions', { params });
  return response.data.data.sessions;
};
