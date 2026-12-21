import { requestApi } from "./request.js";

export async function fetchCurrentUser(accessToken, { signal } = {}) {
  const result = await requestApi("/auth/me", accessToken, {
    signal,
    mapHttpError: (status) =>
      status === 401 || status === 403 ? "api-auth-rejected" : "api-unavailable",
  });
  if (result.success !== true || typeof result.userId !== "string" || !result.userId.trim()) {
    throw new Error("api-invalid-response");
  }

  return result.userId;
}
