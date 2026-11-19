export class ApiError extends Error {
  status: number;
  detail: any;

  constructor(message: string, status: number, detail?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Safely extracts the CSRF token from the browser cookies.
 */
export function getCsrfToken(): string {
  if (typeof document === "undefined") {
    return "";
  }
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}

/**
 * Standardized API client for LMS endpoints.
 * Automatically attaches base URL, credentials, content-type, and CSRF token for mutations.
 */
export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${baseUrl}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  // For mutation requests, attach CSRF token if running in the browser
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken && !headers.has("X-CSRF-Token")) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  // Set default JSON Content-Type if sending a body and not FormData
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: options.credentials || "include",
  });

  if (!response.ok) {
    let errorDetail: any = null;
    let errorMessage = `Request failed with status ${response.status}`;

    try {
      const errorJson = await response.json();
      errorDetail = errorJson.detail || errorJson;
      if (typeof errorDetail === "string") {
        errorMessage = errorDetail;
      } else if (errorDetail && typeof errorDetail === "object" && errorDetail.message) {
        errorMessage = errorDetail.message;
      }
    } catch {
      // Body was not JSON
    }

    throw new ApiError(errorMessage, response.status, errorDetail);
  }

  // Return null if 204 No Content
  if (response.status === 204) {
    return null as unknown as T;
  }

  return response.json();
}
