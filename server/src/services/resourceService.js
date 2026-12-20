import Resource from "../models/Resource.js";
import { processResourceUrl, ResourceUrlError } from "../utils/resourceUrl.js";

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

  if (typeof input.type !== "string" || !resourceTypes.includes(input.type)) {
    throw new ResourceValidationError("type must be note, bookmark, article or youtube");
  }

  if (input.type === "note" && Object.hasOwn(input, "url")) {
    throw new ResourceValidationError("Notes cannot include a URL");
  }

  if (input.type !== "note" && !Object.hasOwn(input, "url")) {
    throw new ResourceValidationError("A URL is required for this resource type");
  }
}

export async function createResource(ownerId, input) {
  validateResourceInput(input);

  const resourceData = { ...input, ownerId };

  if (input.type !== "note") {
    try {
      Object.assign(resourceData, processResourceUrl(input.type, input.url));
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
    const keyPattern = error.keyPattern || {};
    if (error.code === 11000 && keyPattern.ownerId === 1 && keyPattern.normalizedUrl === 1) {
      throw new ResourceServiceError("duplicate-resource", { cause: error });
    }

    throw error;
  }
}

export async function listResources(ownerId, limit) {
  return Resource.find({ ownerId }).sort({ createdAt: -1, _id: -1 }).limit(limit);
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
