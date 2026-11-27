import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'senseidesk_token';

const rawBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5041';
const baseURL = rawBaseUrl.replace(/\/+$/, '');

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    // Avoid double `/api/api/...` when VITE_API_URL already ends with `/api`.
    if (baseURL.endsWith('/api') && config.url?.startsWith('/api/')) {
      config.url = config.url.slice(4);
    }

    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isLoginRequest = requestUrl.includes('/auth/login');

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    return Promise.reject(error);
  }
);

export default api;
