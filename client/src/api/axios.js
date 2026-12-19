import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL,
  withCredentials: true, // Cho phép truyền cookie httpOnly (refresh token)
  headers: {
    'Content-Type': 'application/json'
  }
});

let accessToken = null;
let pendingRefresh = null;
let sessionVersion = 0;

export const setSession = (token) => {
  sessionVersion += 1;
  accessToken = token;
  if (token) {
    localStorage.setItem('pocketly_session', 'active');
  } else {
    localStorage.removeItem('pocketly_session');
  }
};

export const refreshAccess = () => {
  if (!pendingRefresh) {
    const version = sessionVersion;
    pendingRefresh = axios.post(`${baseURL}/auth/refresh-token`, {}, { withCredentials: true })
      .then(({ data }) => {
        if (version !== sessionVersion || !data.data?.accessToken) {
          throw new Error('Phiên đăng nhập đã thay đổi.');
        }
        accessToken = data.data.accessToken;
        return accessToken;
      })
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
};

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  config.sessionVersion = sessionVersion;
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const request = error.config;
    if (error.response?.status !== 401 || !request || request._retry ||
        request.url?.startsWith('/auth/') || !accessToken || request.sessionVersion !== sessionVersion) {
      throw error.response?.data || error;
    }

    request._retry = true;
    try {
      if (request.headers.Authorization === `Bearer ${accessToken}`) {
        await refreshAccess();
      }
    } catch (refreshError) {
      if (request.sessionVersion === sessionVersion && [401, 403].includes(refreshError.response?.status)) {
        setSession(null);
        window.location.replace('/login?expired=true');
      }
      throw refreshError.response?.data || refreshError;
    }
    return api(request);
  }
);
