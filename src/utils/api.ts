import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const encodeGatewayOp = (method: string, path: string): string => {
  const json = JSON.stringify({ m: method.toUpperCase(), p: path });
  if (typeof window === "undefined") {
    return Buffer.from(json, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Route every request through a single opaque POST /api/gateway endpoint
// so backend API paths and query structures are never exposed in browser Network tab.
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (config.url === "/gateway" && config.headers?.["x-ibadah-gw"] === "1") {
    return config;
  }

  const rawMethod = (config.method || "GET").toUpperCase();
  const fullPath = axios.getUri({
    url: config.url || "/",
    params: config.params,
  });
  const normalizedPath = fullPath.startsWith("/") ? fullPath : `/${fullPath}`;
  const op = encodeGatewayOp(rawMethod, normalizedPath);

  (config as InternalAxiosRequestConfig & { _origUrl?: string })._origUrl =
    normalizedPath;
  config.url = "/gateway";
  config.method = "post";
  config.params = undefined;
  config.headers = config.headers ?? {};
  config.headers["x-ibadah-gw"] = "1";

  const isFormData =
    typeof FormData !== "undefined" && config.data instanceof FormData;

  if (isFormData) {
    config.headers["x-ibadah-op"] = op;
    delete config.headers["Content-Type"];
  } else {
    config.headers["Content-Type"] = "application/json";
    config.data = {
      op,
      ...(config.data !== undefined ? { payload: config.data } : {}),
    };
  }

  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(true);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; errorCode?: string }>) => {
    const originalRequest = error.config as typeof error.config & {
      _retry?: boolean;
      _origUrl?: string;
    };
    const url = originalRequest?._origUrl || originalRequest?.url || "";

    const isAuthAction =
      url.includes("/auth/login") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/verify-reset-otp") ||
      url.includes("/auth/reset-password") ||
      url.includes("/auth/change-password") ||
      url.includes("/auth/refresh-token");

    if (
      error.response?.status === 401 &&
      !isAuthAction &&
      originalRequest &&
      !originalRequest._retry
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => api(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await axios.post(
          "/api/gateway",
          { op: encodeGatewayOp("POST", "/auth/refresh-token") },
          { withCredentials: true },
        );
        processQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        if (typeof window !== "undefined") {
          localStorage.removeItem("ibadahAdminUser");
          if (!window.location.pathname.startsWith("/login")) {
            window.location.href = "/login";
          }
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export const getApiErrorMessage = (
  err: unknown,
  fallback = "Something went wrong",
): string => {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; errors?: Array<{ field?: string; message?: string }> }
      | undefined;
    if (data?.errors && data.errors.length > 0) {
      return (
        data.errors
          .map((e) => e.message)
          .filter(Boolean)
          .join(", ") ||
        data.message ||
        fallback
      );
    }
    return data?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};
