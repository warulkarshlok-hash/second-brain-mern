export function serializeResource(resource) {
  const value = resource.toObject();
  delete value.ownerId;
  delete value.normalizedUrl;
  delete value.__v;
  return value;
}
