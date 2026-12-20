import Resource from "../models/Resource.js";
import { inferResourceType, processResourceUrl, ResourceUrlError } from "../utils/resourceUrl.js";

const resourceTypes = ["note", "bookmark", "article", "youtube"];
const allowedFields = new Set([
  "type",
  "title",
  "description",
  "content",
  "url",
  "tags",
  "isFavourite",
  "status",
]);
const allowedUpdateFields = new Set([
  "title",
  "description",
  "content",
  "url",
  "tags",
  "isFavourite",
  "status",
]);

export class ResourceServiceError extends Error {
  constructor(code, options) {
    super(code, options);
    this.name = "ResourceServiceError";
    this.code = code;
  }
}

export class ResourceValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ResourceValidationError";
  }
}

export function validateResourceInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ResourceValidationError("Request body must be a JSON object");
  }

  for (const [field, value] of Object.entries(input)) {
    if (!allowedFields.has(field)) {
      throw new ResourceValidationError("Request contains an unsupported field");
    }

    if (field === "type" || field === "title" || field === "description" || field === "content") {
      if (typeof value !== "string") {
        throw new ResourceValidationError(`${field} must be a string`);
      }
    } else if (field === "url") {
      if (typeof value !== "string") {
        throw new ResourceValidationError("url must be a string");
      }
    } else if (field === "tags") {
      if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string")) {
        throw new ResourceValidationError("tags must be an array of strings");
      }
    } else if (field === "isFavourite" && typeof value !== "boolean") {
      throw new ResourceValidationError("isFavourite must be a boolean");
    } else if (field === "status" && typeof value !== "string") {
      throw new ResourceValidationError("status must be a string");
    }
  }

  let type = input.type;
  if (type === undefined && !Object.hasOwn(input, "type") && Object.hasOwn(input, "url")) {
    try {
      type = inferResourceType(input.url);
    } catch (error) {
      if (error instanceof ResourceUrlError) {
        throw new ResourceValidationError(error.message);
      }

      throw error;
    }
  }

  if (typeof type !== "string" || !resourceTypes.includes(type)) {
    throw new ResourceValidationError("type must be note, bookmark, article or youtube");
  }

  if (type === "note" && Object.hasOwn(input, "url")) {
    throw new ResourceValidationError("Notes cannot include a URL");
  }

  if (type !== "note" && !Object.hasOwn(input, "url")) {
    throw new ResourceValidationError("A URL is required for this resource type");
  }

  return type;
}

function validateResourceUpdate(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ResourceValidationError("Request body must be a JSON object");
  }

  const fields = Object.keys(input);
  if (fields.length === 0) {
    throw new ResourceValidationError("Request body must include at least one editable field");
  }

  for (const [field, value] of Object.entries(input)) {
    if (!allowedUpdateFields.has(field)) {
      throw new ResourceValidationError("Request contains an unsupported field");
    }

    if (field === "title" || field === "content" || field === "url" || field === "status") {
      if (typeof value !== "string") {
        throw new ResourceValidationError(`${field} must be a string`);
      }
    } else if (field === "description") {
      if (value !== null && typeof value !== "string") {
        throw new ResourceValidationError("description must be a string or null");
      }
    } else if (field === "tags") {
      if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string")) {
        throw new ResourceValidationError("tags must be an array of strings");
      }
    } else if (field === "isFavourite" && typeof value !== "boolean") {
      throw new ResourceValidationError("isFavourite must be a boolean");
    }
  }
}

function isDuplicateResourceError(error) {
  const keyPattern = error.keyPattern || {};
  return error.code === 11000 && keyPattern.ownerId === 1 && keyPattern.normalizedUrl === 1;
}

export async function createResource(ownerId, input) {
  const type = validateResourceInput(input);

  const resourceData = { ...input, type, ownerId };

  if (type !== "note") {
    try {
      Object.assign(resourceData, processResourceUrl(type, input.url));
    } catch (error) {
      if (error instanceof ResourceUrlError) {
        throw new ResourceValidationError(error.message);
      }

      throw error;
    }

    if (!Object.hasOwn(input, "title")) {
      resourceData.title = new URL(resourceData.url).hostname;
    }
  }

  try {
    return await Resource.create(resourceData);
  } catch (error) {
    if (isDuplicateResourceError(error)) {
      throw new ResourceServiceError("duplicate-resource", { cause: error });
    }

    throw error;
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listResources(ownerId, options) {
  const filter = { ownerId };

  if (options.type) {
    filter.type = options.type;
  }

  if (options.tag) {
    filter.tags = options.tag;
  }

  if (options.view === "inbox") {
    filter.status = "inbox";
  } else if (options.view === "favourites") {
    filter.isFavourite = true;
  }

  if (options.q) {
    const phrase = new RegExp(escapeRegex(options.q), "i");
    filter.$or = [
      { title: phrase },
      { description: phrase },
      { content: phrase },
      { tags: phrase },
    ];
  }

  const direction = options.sort === "oldest" ? 1 : -1;
  const sort = { createdAt: direction, _id: direction };
  const skip = (options.page - 1) * options.limit;
  const [resources, total] = await Promise.all([
    Resource.find(filter).sort(sort).skip(skip).limit(options.limit),
    Resource.countDocuments(filter),
  ]);

  return { resources, total };
}

export async function getDashboardStats(ownerId) {
  const [results, recentResources] = await Promise.all([
    Resource.aggregate([
      { $match: { ownerId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          notes: { $sum: { $cond: [{ $eq: ["$type", "note"] }, 1, 0] } },
          bookmarks: { $sum: { $cond: [{ $eq: ["$type", "bookmark"] }, 1, 0] } },
          articles: { $sum: { $cond: [{ $eq: ["$type", "article"] }, 1, 0] } },
          youtube: { $sum: { $cond: [{ $eq: ["$type", "youtube"] }, 1, 0] } },
          inbox: { $sum: { $cond: [{ $eq: ["$status", "inbox"] }, 1, 0] } },
          favourites: { $sum: { $cond: [{ $eq: ["$isFavourite", true] }, 1, 0] } },
        },
      },
      { $project: { _id: 0 } },
    ]),
    Resource.find({ ownerId }).sort({ createdAt: -1, _id: -1 }).limit(5),
  ]);

  const stats = results[0] || {
    total: 0,
    notes: 0,
    bookmarks: 0,
    articles: 0,
    youtube: 0,
    inbox: 0,
    favourites: 0,
  };

  return { stats, recentResources };
}

export async function getResource(ownerId, resourceId) {
  if (typeof resourceId !== "string" || !/^[a-f\d]{24}$/i.test(resourceId)) {
    throw new ResourceServiceError("invalid-id");
  }

  const resource = await Resource.findOne({ _id: resourceId, ownerId });
  if (!resource) {
    throw new ResourceServiceError("not-found");
  }

  return resource;
}

export async function updateResource(ownerId, resourceId, input) {
  if (typeof resourceId !== "string" || !/^[a-f\d]{24}$/i.test(resourceId)) {
    throw new ResourceServiceError("invalid-id");
  }

  validateResourceUpdate(input);

  const resource = await Resource.findOne({ _id: resourceId, ownerId });
  if (!resource) {
    throw new ResourceServiceError("not-found");
  }

  let urlFields;
  if (Object.hasOwn(input, "url")) {
    if (resource.type === "note") {
      throw new ResourceValidationError("Notes cannot include a URL");
    }

    try {
      urlFields = processResourceUrl(resource.type, input.url);
    } catch (error) {
      if (error instanceof ResourceUrlError) {
        throw new ResourceValidationError(error.message);
      }

      throw error;
    }
  }

  for (const [field, value] of Object.entries(input)) {
    if (field === "url") {
      continue;
    }

    resource.set(field, field === "description" && value === null ? undefined : value);
  }

  if (urlFields) {
    for (const [field, value] of Object.entries(urlFields)) {
      resource.set(field, value);
    }
  }

  resource.$where = { ownerId };

  try {
    return await resource.save();
  } catch (error) {
    if (error.name === "DocumentNotFoundError") {
      throw new ResourceServiceError("not-found", { cause: error });
    }

    if (isDuplicateResourceError(error)) {
      throw new ResourceServiceError("duplicate-resource", { cause: error });
    }

    throw error;
  }
}

export async function deleteResource(ownerId, resourceId) {
  if (typeof resourceId !== "string" || !/^[a-f\d]{24}$/i.test(resourceId)) {
    throw new ResourceServiceError("invalid-id");
  }

  const result = await Resource.deleteOne({ _id: resourceId, ownerId });
  if (result.deletedCount === 0) {
    throw new ResourceServiceError("not-found");
  }
}
