import axios from "axios";

const rawBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:8080";
const baseURL = rawBaseUrl.replace(/\/api\/?$/i, "").replace(/\/+$/, "");

const api = axios.create({
  baseURL,
  withCredentials: true,
});

export default api;
