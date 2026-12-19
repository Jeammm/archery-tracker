import axios from "axios";
import { BASE_BACKEND_URL } from "./baseUrl";

export const USER_STORAGE_KEY = "user";

/** Axios instance for the backend: adds the bearer token and signs out on 401. */
export const api = axios.create({ baseURL: BASE_BACKEND_URL });

api.interceptors.request.use((config) => {
  const stored = localStorage.getItem(USER_STORAGE_KEY);
  if (stored) {
    try {
      const { token } = JSON.parse(stored);
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      localStorage.removeItem(USER_STORAGE_KEY);
      if (!window.location.pathname.startsWith("/login")) {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.assign(`/login?next=${next}`);
      }
    }
    return Promise.reject(error);
  },
);

/** Human-readable message from an API error. */
export const apiErrorMessage = (error: unknown, fallback = "Something went wrong") => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error || error.response?.data?.message || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
};

/** Upload a recording straight to object storage with a presigned PUT URL. */
export const uploadToPresignedUrl = (
  url: string,
  blob: Blob,
  onProgress?: (percent: number) => void,
) =>
  axios.put(url, blob, {
    headers: { "Content-Type": blob.type || "video/webm" },
    onUploadProgress: (event) => {
      if (event.total && onProgress) onProgress(Math.round((event.loaded * 100) / event.total));
    },
  });
