function getApiBaseUrl() {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");

  if (!apiBaseUrl) {
    throw new Error("api-not-configured");
  }

  return apiBaseUrl;
}

export async function requestApi(
  path,
  accessToken,
  { body, signal, mapHttpError, method = body === undefined ? "GET" : "POST" } = {},
) {
  const url = `${getApiBaseUrl()}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new Error("api-unavailable", { cause: error });
  }

  if (!response.ok) {
    const defaultErrors = {
      400: "resource-invalid",
      401: "api-auth-rejected",
      403: "api-auth-rejected",
      409: "resource-duplicate",
    };
    const errorCode = mapHttpError
      ? mapHttpError(response.status)
      : defaultErrors[response.status] || "api-unavailable";
    const error = new Error(errorCode);
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  try {
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new Error("api-invalid-response", { cause: error });
  }
}
