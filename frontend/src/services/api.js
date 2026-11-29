import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractErrorMessage(err, fallback = 'Unable to reach LOYALTYIQ backend.') {
  if (err?.response?.data?.detail) {
    return typeof err.response.data.detail === 'string'
      ? err.response.data.detail
      : JSON.stringify(err.response.data.detail);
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

