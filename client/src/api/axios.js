import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL,
  withCredentials: true, // Cho phép truyền cookie httpOnly (refresh token)
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

let accessToken = null;
let pendingRefresh = null;
let sessionVersion = 0;

export const setSession = (token, { persist = true } = {}) => {
  sessionVersion += 1;
  accessToken = token;
  if (!persist) return;
  if (token) {
    localStorage.setItem('pocketly_session', 'active');
  } else {
    localStorage.removeItem('pocketly_session');
  }
};

export const refreshAccess = () => {
  if (!pendingRefresh) {
    const version = sessionVersion;
    pendingRefresh = axios.post(`${baseURL}/auth/refresh-token`, {}, { withCredentials: true, timeout: 30000 })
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
    if (['ECONNABORTED', 'ETIMEDOUT'].includes(error.code)) {
      error.message = ['post', 'put', 'patch', 'delete'].includes(request?.method)
        ? 'Chưa xác nhận được kết quả lưu. Hãy kiểm tra dữ liệu trước khi thử lại để tránh tạo trùng.'
        : 'Kết nối mất quá nhiều thời gian. Vui lòng thử lại.';
    } else if (error.code === 'ERR_NETWORK' && !error.response) {
      error.message = ['post', 'put', 'patch', 'delete'].includes(request?.method)
        ? 'Mất kết nối tới máy chủ, chưa xác nhận được kết quả lưu. Hãy kiểm tra dữ liệu trước khi thử lại để tránh tạo trùng.'
        : 'Không thể kết nối tới máy chủ. Hãy kiểm tra mạng hoặc máy chạy Pocketly rồi thử lại.';
    }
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
