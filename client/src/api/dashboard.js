function getApiBaseUrl() {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");

  if (!apiBaseUrl) {
    throw new Error("api-not-configured");
  }

  return apiBaseUrl;
}

async function requestApi(path, accessToken, { body, signal } = {}) {
  const url = `${getApiBaseUrl()}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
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
    const errorCode = {
      400: "resource-invalid",
      401: "api-auth-rejected",
      403: "api-auth-rejected",
      409: "resource-duplicate",
    }[response.status];
    const error = new Error(errorCode || "api-unavailable");
    error.status = response.status;
    throw error;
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

function isNonnegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function isValidResource(resource) {
  if (
    resource === null ||
    typeof resource !== "object" ||
    typeof resource._id !== "string" ||
    typeof resource.title !== "string" ||
    !resource.title.trim() ||
    !["note", "bookmark", "article", "youtube"].includes(resource.type) ||
    typeof resource.createdAt !== "string" ||
    Number.isNaN(new Date(resource.createdAt).getTime())
  ) {
    return false;
  }

  if (resource.type === "note") {
    return resource.url === undefined;
  }

  if (typeof resource.url !== "string") {
    return false;
  }

  try {
    const url = new URL(resource.url);
    return (
      (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password
    );
  } catch {
    return false;
  }
}

export async function fetchDashboard(accessToken, { signal } = {}) {
  const result = await requestApi("/dashboard/stats", accessToken, { signal });
  const statKeys = ["total", "notes", "bookmarks", "articles", "youtube", "inbox", "favourites"];

  if (
    result?.success !== true ||
    !result.stats ||
    !statKeys.every((key) => isNonnegativeInteger(result.stats[key])) ||
    !Array.isArray(result.recentResources) ||
    !result.recentResources.every(isValidResource)
  ) {
    throw new Error("api-invalid-response");
  }

  return {
    stats: result.stats,
    recentResources: result.recentResources.slice(0, 5),
  };
}

export async function createUrlResource(accessToken, url, { signal } = {}) {
  const result = await requestApi("/resources", accessToken, {
    body: { url },
    signal,
  });

  if (result?.success !== true || !isValidResource(result.resource)) {
    throw new Error("api-invalid-response");
  }

  return result.resource;
}

export function getDashboardErrorMessage(error) {
  const messages = {
    "api-not-configured": "The API address is not configured for this application.",
    "api-auth-rejected": "Your session could not be verified. Sign in again and retry.",
    "api-unavailable": "The API is unavailable right now. Check your connection and retry.",
    "api-invalid-response": "The API returned an unexpected response. Please retry.",
    "resource-duplicate": "This resource is already saved in your library.",
    "resource-invalid": "This URL could not be saved. Check that it is a valid HTTP or HTTPS link.",
  };

  return messages[error?.message] || "Something went wrong. Please try again.";
}
