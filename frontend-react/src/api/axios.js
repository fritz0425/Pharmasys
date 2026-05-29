import axios from "axios";
import { getStoredAuth } from './authStorage';

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3300/api/v1',
    headers: {
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use((config) => {
    const storedAuth = getStoredAuth();
    const token = storedAuth?.token;

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

export default api;
