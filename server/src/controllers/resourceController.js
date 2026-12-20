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
    const queryKeys = Object.keys(req.query);
    if (queryKeys.some((key) => key !== "limit")) {
      throw new ResourceValidationError("Only the limit query parameter is supported");
    }

    const rawLimit = req.query.limit;
    let limit = defaultLimit;
    if (rawLimit !== undefined) {
      if (typeof rawLimit !== "string" || !/^[1-9]\d*$/.test(rawLimit)) {
        throw new ResourceValidationError("limit must be a positive integer");
      }

      limit = Number(rawLimit);
      if (!Number.isSafeInteger(limit) || limit > maximumLimit) {
        throw new ResourceValidationError("limit cannot exceed 50");
      }
    }

    const resources = await listResources(req.userId, limit);
    return res.status(200).json({
      success: true,
      resources: resources.map(serializeResource),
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
