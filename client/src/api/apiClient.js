import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Prefer per-tab sessionStorage token so Buyer & Seller tabs in the same browser don't overwrite each other
apiClient.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('nexo_tab_token') || localStorage.getItem('nexo_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default apiClient;
