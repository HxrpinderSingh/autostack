import axios from "axios";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Attach token from localStorage as fallback (cookies may be blocked cross-site)
api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem("autostack_token");
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// Lightweight fingerprint (no library): stored in localStorage, random
export function getFingerprint() {
  let fp = localStorage.getItem("autostack_fp");
  if (!fp) {
    fp = "fp_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem("autostack_fp", fp);
  }
  return fp;
}
