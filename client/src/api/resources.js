import { requestApi } from "./request.js";

const resourceTypes = ["note", "bookmark", "article", "youtube"];
export const RESOURCE_PAGE_SIZE = 12;

export function getResourceViewKey(userId, { type, view, page, q, tag, sort }) {
  return JSON.stringify([userId, type || "", view, page, q || "", tag || "", sort || "newest"]);
}

function isNonnegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function isValidResource(resource) {
  if (
    resource === null ||
    typeof resource !== "object" ||
    typeof resource._id !== "string" ||
    typeof resource.title !== "string" ||
    !resource.title.trim() ||
    !resourceTypes.includes(resource.type) ||
    typeof resource.createdAt !== "string" ||
    Number.isNaN(new Date(resource.createdAt).getTime())
  ) {
    return false;
  }

  if (resource.type === "note") {
    return resource.url === undefined && typeof resource.content === "string";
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

function isValidLibraryResource(resource) {
  return (
    isValidResource(resource) &&
    typeof resource._id === "string" &&
    resource._id.length > 0 &&
    typeof resource.isFavourite === "boolean" &&
    ["inbox", "organized"].includes(resource.status) &&
    Array.isArray(resource.tags) &&
    resource.tags.length <= 10 &&
    resource.tags.every((tag) => typeof tag === "string" && tag.length > 0 && tag.length <= 32) &&
    (resource.description === undefined || typeof resource.description === "string") &&
    (resource.content === undefined || typeof resource.content === "string") &&
    (resource.type !== "note" ||
      (typeof resource.content === "string" && resource.content.trim().length > 0))
  );
}

export async function fetchResources(
  accessToken,
  { type, view = "all", page = 1, q, tag, sort = "newest", signal },
) {
  const search = typeof q === "string" ? q.trim() : "";
  const normalizedTag = typeof tag === "string" ? tag.trim().toLowerCase() : "";
  if (
    (type !== undefined && !resourceTypes.includes(type)) ||
    !["all", "inbox", "favourites"].includes(view) ||
    !["newest", "oldest"].includes(sort) ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger((page - 1) * RESOURCE_PAGE_SIZE) ||
    search.length > 100 ||
    normalizedTag.length > 32
  ) {
    throw new Error("resource-invalid");
  }

  const query = new URLSearchParams({
    view,
    page: String(page),
    limit: String(RESOURCE_PAGE_SIZE),
  });
  if (search) {
    query.set("q", search);
  }
  if (normalizedTag) {
    query.set("tag", normalizedTag);
  }
  if (sort !== "newest") {
    query.set("sort", sort);
  }
  if (type) {
    query.set("type", type);
  }

  const result = await requestApi(`/resources?${query}`, accessToken, { signal });
  if (
    result?.success !== true ||
    !Array.isArray(result.items) ||
    !result.items.every(isValidLibraryResource) ||
    result.page !== page ||
    result.limit !== RESOURCE_PAGE_SIZE ||
    !isNonnegativeInteger(result.total)
  ) {
    throw new Error("api-invalid-response");
  }

  return { items: result.items, page: result.page, limit: result.limit, total: result.total };
}

export async function createResource(accessToken, resource, { signal } = {}) {
  const result = await requestApi("/resources", accessToken, {
    body: resource,
    signal,
  });

  if (result?.success !== true || !isValidLibraryResource(result.resource)) {
    throw new Error("api-invalid-response");
  }

  return result.resource;
}

function mapResourceMutationError(status) {
  if (status === 404) {
    return "resource-not-found";
  }
  if (status === 409) {
    return "resource-duplicate";
  }
  if (status === 400) {
    return "resource-invalid";
  }
  if (status === 401 || status === 403) {
    return "api-auth-rejected";
  }
  return "api-unavailable";
}

export async function updateResource(accessToken, resourceId, changes, { signal } = {}) {
  if (
    !changes ||
    typeof changes !== "object" ||
    Array.isArray(changes) ||
    Object.keys(changes).length === 0
  ) {
    throw new Error("resource-invalid");
  }

  const result = await requestApi(`/resources/${encodeURIComponent(resourceId)}`, accessToken, {
    body: changes,
    method: "PATCH",
    mapHttpError: mapResourceMutationError,
    signal,
  });

  if (
    result?.success !== true ||
    !isValidLibraryResource(result.resource) ||
    result.resource._id !== resourceId
  ) {
    throw new Error("api-invalid-response");
  }

  return result.resource;
}

export async function deleteResource(accessToken, resourceId, { signal } = {}) {
  await requestApi(`/resources/${encodeURIComponent(resourceId)}`, accessToken, {
    method: "DELETE",
    mapHttpError: mapResourceMutationError,
    signal,
  });
}

export function getResourceErrorMessage(error) {
  const messages = {
    "api-not-configured": "The API address is not configured for this application.",
    "api-auth-rejected": "Your session could not be verified. Sign in again and retry.",
    "api-unavailable": "The API is unavailable right now. Check your connection and retry.",
    "api-invalid-response": "The API returned an unexpected response. Please retry.",
    "resource-duplicate": "This resource is already saved in your library.",
    "resource-invalid": "Some details are invalid. Review the fields and try again.",
    "resource-not-found": "This resource is no longer available. Refresh your library and retry.",
  };

  return messages[error?.message] || "Something went wrong. Please try again.";
}
