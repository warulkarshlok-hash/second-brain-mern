export async function fetchCurrentUser(accessToken, { signal } = {}) {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");

  if (!apiBaseUrl) {
    throw new Error("api-not-configured");
  }

  let response;
  try {
    response = await fetch(`${apiBaseUrl}/auth/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new Error("api-unavailable", { cause: error });
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("api-auth-rejected");
    }

    throw new Error("api-unavailable");
  }

  const result = await response.json();
  if (result.success !== true || typeof result.userId !== "string" || !result.userId.trim()) {
    throw new Error("api-invalid-response");
  }

  return result.userId;
}
