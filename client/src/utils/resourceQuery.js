import { RESOURCE_PAGE_SIZE } from "../api/resources.js";

export const resourceTypes = ["note", "bookmark", "article", "youtube"];

export function parseResourceQuery(searchParams, routeType) {
  const rawPage = searchParams.get("page");
  const pageNumber = Number(rawPage);
  const page =
    rawPage &&
    /^[1-9]\d*$/.test(rawPage) &&
    Number.isSafeInteger(pageNumber) &&
    Number.isSafeInteger((pageNumber - 1) * RESOURCE_PAGE_SIZE)
      ? pageNumber
      : 1;
  const rawSearch = searchParams.get("q") || "";
  const rawTag = (searchParams.get("tag") || "").trim().toLowerCase();
  const rawType = searchParams.get("type");
  const rawSort = searchParams.get("sort");

  return {
    q: rawSearch.trim().slice(0, 100),
    tag: rawTag.length > 0 && rawTag.length <= 32 ? rawTag : "",
    type: routeType || (resourceTypes.includes(rawType) ? rawType : ""),
    sort: rawSort === "oldest" ? "oldest" : "newest",
    page,
  };
}

export function updateResourceQuery(searchParams, updates, { resetPage = false } = {}) {
  const next = new URLSearchParams(searchParams);
  for (const [key, value] of Object.entries(updates)) {
    if (key === "q") {
      const normalized = String(value || "")
        .trim()
        .slice(0, 100);
      normalized ? next.set("q", normalized) : next.delete("q");
    } else if (key === "tag") {
      const normalized = String(value || "")
        .trim()
        .toLowerCase();
      normalized && normalized.length <= 32 ? next.set("tag", normalized) : next.delete("tag");
    } else if (key === "type") {
      resourceTypes.includes(value) ? next.set("type", value) : next.delete("type");
    } else if (key === "sort") {
      value === "oldest" ? next.set("sort", "oldest") : next.delete("sort");
    } else if (key === "page") {
      const page = Number(value);
      Number.isSafeInteger(page) &&
      page > 1 &&
      Number.isSafeInteger((page - 1) * RESOURCE_PAGE_SIZE)
        ? next.set("page", String(page))
        : next.delete("page");
    }
  }
  if (resetPage) {
    next.delete("page");
  }
  return next;
}

export function clearResourceFilters(searchParams) {
  const next = new URLSearchParams(searchParams);
  for (const key of ["q", "type", "tag", "sort", "page"]) {
    next.delete(key);
  }
  return next;
}

export function resourceMatchesQuery(resource, { type, view, q, tag }) {
  return (
    (!type || resource.type === type) &&
    (view !== "inbox" || resource.status === "inbox") &&
    (view !== "favourites" || resource.isFavourite) &&
    (!tag || resource.tags?.some((itemTag) => itemTag.toLowerCase() === tag)) &&
    (!q ||
      [resource.title, resource.description, resource.content, ...(resource.tags || [])]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(q.toLowerCase())))
  );
}
