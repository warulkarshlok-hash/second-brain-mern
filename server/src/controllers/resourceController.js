import {
  createResource,
  deleteResource,
  getResource,
  listResources,
  ResourceServiceError,
  ResourceValidationError,
  updateResource,
} from "../services/resourceService.js";

const defaultLimit = 20;
const maximumLimit = 50;
const resourceTypes = new Set(["note", "bookmark", "article", "youtube"]);
const views = new Set(["all", "inbox", "favourites"]);
const sortOrders = new Set(["newest", "oldest"]);
const listQueryParameters = new Set(["q", "type", "tag", "view", "sort", "page", "limit"]);

function sendResourceError(error, res, next) {
  if (error instanceof ResourceValidationError || error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message:
        error instanceof ResourceValidationError ? error.message : "Resource validation failed",
    });
  }

  if (error instanceof ResourceServiceError) {
    const responses = {
      "duplicate-resource": [409, "A resource with this URL already exists"],
      "invalid-id": [400, "Resource ID must be a valid MongoDB ObjectId"],
      "not-found": [404, "Resource not found"],
    };
    const [status, message] = responses[error.code] || [500, "Internal server error"];
    return res.status(status).json({ success: false, message });
  }

  return next(error);
}

function serializeResource(resource) {
  const value = resource.toObject();
  delete value.ownerId;
  delete value.normalizedUrl;
  delete value.__v;
  return value;
}

function parseListQuery(query) {
  for (const [key, value] of Object.entries(query)) {
    if (!listQueryParameters.has(key)) {
      throw new ResourceValidationError("Unsupported list query parameter");
    }

    if (typeof value !== "string") {
      throw new ResourceValidationError(`${key} must be provided once as a string`);
    }
  }

  const q = query.q?.trim() || undefined;
  if (q && q.length > 100) {
    throw new ResourceValidationError("q cannot exceed 100 characters");
  }

  if (query.type !== undefined && !resourceTypes.has(query.type)) {
    throw new ResourceValidationError("type is not supported");
  }

  const tag = query.tag?.trim().toLowerCase();
  if (query.tag !== undefined && (!tag || tag.length > 32)) {
    throw new ResourceValidationError("tag must contain between 1 and 32 characters");
  }

  const view = query.view ?? "all";
  if (!views.has(view)) {
    throw new ResourceValidationError("view must be all, inbox or favourites");
  }

  const sort = query.sort ?? "newest";
  if (!sortOrders.has(sort)) {
    throw new ResourceValidationError("sort must be newest or oldest");
  }

  function parsePositiveInteger(value, fallback, field) {
    if (value === undefined) {
      return fallback;
    }

    if (!/^[1-9]\d*$/.test(value)) {
      throw new ResourceValidationError(`${field} must be a positive integer`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
      throw new ResourceValidationError(`${field} must be a positive safe integer`);
    }

    return parsed;
  }

  const page = parsePositiveInteger(query.page, 1, "page");
  const limit = parsePositiveInteger(query.limit, defaultLimit, "limit");
  if (limit > maximumLimit) {
    throw new ResourceValidationError("limit cannot exceed 50");
  }

  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw new ResourceValidationError("Requested page offset is too large");
  }

  return { q, type: query.type, tag, view, sort, page, limit };
}

export async function create(req, res, next) {
  try {
    const resource = await createResource(req.userId, req.body);
    return res.status(201).json({
      success: true,
      resource: serializeResource(resource),
    });
  } catch (error) {
    return sendResourceError(error, res, next);
  }
}

export async function list(req, res, next) {
  try {
    const options = parseListQuery(req.query);
    const { resources, total } = await listResources(req.userId, options);
    return res.status(200).json({
      success: true,
      items: resources.map(serializeResource),
      page: options.page,
      limit: options.limit,
      total,
    });
  } catch (error) {
    return sendResourceError(error, res, next);
  }
}

export async function getById(req, res, next) {
  try {
    const resource = await getResource(req.userId, req.params.id);
    return res.status(200).json({
      success: true,
      resource: serializeResource(resource),
    });
  } catch (error) {
    return sendResourceError(error, res, next);
  }
}

export async function update(req, res, next) {
  try {
    const resource = await updateResource(req.userId, req.params.id, req.body);
    return res.status(200).json({
      success: true,
      resource: serializeResource(resource),
    });
  } catch (error) {
    return sendResourceError(error, res, next);
  }
}

export async function remove(req, res, next) {
  try {
    await deleteResource(req.userId, req.params.id);
    return res.status(204).end();
  } catch (error) {
    return sendResourceError(error, res, next);
  }
}
