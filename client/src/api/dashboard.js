import { requestApi } from "./request.js";
import { getResourceErrorMessage, isValidResource } from "./resources.js";

function isNonnegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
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
  if (error?.message === "resource-invalid") {
    return "This URL could not be saved. Check that it is a valid HTTP or HTTPS link.";
  }

  return getResourceErrorMessage(error);
}
