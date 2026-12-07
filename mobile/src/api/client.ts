import axios, { InternalAxiosRequestConfig } from 'axios';
import { isDataChangingRequest, notifyDataChanged } from '../utils/liveData';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
type TokenGetter = ((opts?: { skipCache?: boolean }) => Promise<string | null>) | null;
let tokenGetter: TokenGetter = null;

export function setApiTokenGetter(getter: TokenGetter) {
  tokenGetter = getter;
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Client': 'NexStep-Mobile/2.0',
    // Skips the browser warning page of a free ngrok tunnel; harmless elsewhere.
    'ngrok-skip-browser-warning': 'true',
  },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if ((config as any)._retriedWithFreshToken) return config; // keeps the fresh token set below
  const method = String(config.method || 'get').toUpperCase();
  const skipCache = method !== 'GET' && method !== 'HEAD';
  const token = tokenGetter ? await tokenGetter({ skipCache }).catch(() => null) : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Tell open screens that saved data changed, so numbers like the readiness ring update straight away.
apiClient.interceptors.response.use((response) => {
  if (isDataChangingRequest(response.config?.method, response.config?.url)) notifyDataChanged();
  return response;
}, async (error) => {
  // A token that is out of date (for example after the phone slept, or after the
  // account changed on the server) is refused with 401. Get a fresh one from Clerk
  // and try once more, instead of showing empty pages and the Free plan.
  const config: any = error?.config;
  if (error?.response?.status === 401 && config && !config._retriedWithFreshToken && tokenGetter) {
    config._retriedWithFreshToken = true;
    const fresh = await tokenGetter({ skipCache: true }).catch(() => null);
    if (fresh) {
      config.headers = { ...(config.headers || {}), Authorization: `Bearer ${fresh}` };
      return apiClient.request(config);
    }
  }
  return Promise.reject(error);
});

/** Base URL and auth header for requests axios can't make well (raw audio upload / playback). */
export const API_BASE_URL = BASE_URL;
export async function authHeader(): Promise<Record<string, string>> {
  const token = tokenGetter ? await tokenGetter({ skipCache: true }).catch(() => null) : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
