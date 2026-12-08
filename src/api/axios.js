import axios from 'axios';

const FALLBACK_BASE_URL = 'http://localhost:3000';

export const baseURL = import.meta.env.VITE_API_URL || FALLBACK_BASE_URL;
const api = axios.create({
  baseURL,
});

let refreshInProgress = null;
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const requestUrl = originalRequest?.url ?? '';
    const endpointAuth = /(^|\/)auth\/(login|refresh)$/.test(requestUrl);

    if (error.response?.status === 401 && !originalRequest._retry && !endpointAuth) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        
        if (!refreshInProgress) {
          refreshInProgress = api
            .post('auth/refresh', { refreshToken })
            .finally(() => {
              refreshInProgress = null;
            });
        }

        const res = await refreshInProgress;

        const newToken = res.data.data.token;
        localStorage.setItem('token', newToken);

        const newRefreshToken = res.data.data.refreshToken;
        if (newRefreshToken) localStorage.setItem('refreshToken', newRefreshToken);

        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        refreshInProgress = null;
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;