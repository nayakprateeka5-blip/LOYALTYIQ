import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api';

const SESSION_KEY = 'loyaltyiq_auth_session';

export function getStoredSession() {
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = store.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.token) return parsed;
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

export function setStoredSession(session, rememberMe = false) {
  clearStoredSession();
  const target = rememberMe ? window.localStorage : window.sessionStorage;
  target.setItem(SESSION_KEY, JSON.stringify({ ...session, rememberMe: Boolean(rememberMe) }));
}

export function clearStoredSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const session = getStoredSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = error?.config?.url || '';
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/verify-otp') ||
      reqUrl.includes('/auth/resend-otp') ||
      reqUrl.includes('/auth/forgot-password') ||
      reqUrl.includes('/auth/reset-password');
    if (error?.response?.status === 401 && !isAuthEndpoint) {
      clearStoredSession();
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);

export function extractErrorMessage(err, fallback = 'Unable to reach LOYALTYIQ backend.') {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join(' ');
  }
  const details = err?.response?.data?.details;
  if (Array.isArray(details) && details.length > 0) {
    return details.map((d) => d.msg || JSON.stringify(d)).join(' ');
  }
  if (err?.response?.data?.error) {
    return err.response.data.error;
  }
  if (err?.message) {
    return err.message;
  }
  return fallback;
}

export const loyaltyApi = {
  getHealth: () => apiClient.get('/health').then((r) => r.data.data),
  getModelInfo: () => apiClient.get('/model/info').then((r) => r.data.data),

  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  verifyOtp: (payload) => apiClient.post('/auth/verify-otp', payload).then((r) => r.data.data),
  resendOtp: (payload) => apiClient.post('/auth/resend-otp', payload).then((r) => r.data.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data.data),
  getMe: () => apiClient.get('/auth/me').then((r) => r.data.data),
  forgotPassword: (payload) =>
    apiClient.post('/auth/forgot-password', payload).then((r) => r.data.data),
  resetPassword: (payload) =>
    apiClient.post('/auth/reset-password', payload).then((r) => r.data.data),
  listUsers: () => apiClient.get('/auth/users').then((r) => r.data.data),
  updateUserRole: (userId, role) =>
    apiClient.patch(`/auth/users/${userId}/role`, { role }).then((r) => r.data.data),

  getOverview: () => apiClient.get('/analytics/overview').then((r) => r.data.data),
  getAnalyticsBreakdown: (params = {}) =>
    apiClient.get('/analytics/breakdown', { params }).then((r) => r.data.data),

  getCustomers: (params = {}) =>
    apiClient.get('/customers', { params }).then((r) => r.data),
  getCustomerDetail: (customerId) =>
    apiClient.get(`/customers/${encodeURIComponent(customerId)}`).then((r) => r.data.data),
  analyzeExistingCustomer: (customerId, saveRecommendation = false) =>
    apiClient
      .post(`/customers/${encodeURIComponent(customerId)}/analyze?save_recommendation=${saveRecommendation}`)
      .then((r) => r.data.data),

  analyzeCustomer: (payload) =>
    apiClient.post('/analyze', payload).then((r) => r.data.data),
  getRecentPredictions: (limit = 12) =>
    apiClient.get('/predictions/recent', { params: { limit } }).then((r) => r.data.data),

  getRetentionActions: (params = {}) =>
    apiClient.get('/retention/actions', { params }).then((r) => r.data),
  createRetentionAction: (payload) =>
    apiClient.post('/retention/actions', payload).then((r) => r.data.data),
  getRetentionSummary: () =>
    apiClient.get('/retention/summary').then((r) => r.data.data),
  decideRetentionAction: (actionId, payload) =>
    apiClient.patch(`/retention/actions/${actionId}/decision`, payload).then((r) => r.data.data),
};
