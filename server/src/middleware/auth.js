import { auth } from "express-oauth2-jwt-bearer";

let authMiddleware;

function isValidIssuerUrl(value) {
  try {
    const issuerUrl = new URL(value);
    return (
      issuerUrl.protocol === "https:" &&
      issuerUrl.hostname.length > 0 &&
      !issuerUrl.username &&
      !issuerUrl.password &&
      !issuerUrl.search &&
      !issuerUrl.hash
    );
  } catch {
    return false;
  }
}

function createAuthError(status) {
  const error = new Error("Authentication failed");
  error.status = status;
  return error;
}

export function validateAuthConfig() {
  authMiddleware = undefined;
  const issuerBaseURL = process.env.AUTH0_ISSUER_BASE_URL?.trim();
  const audience = process.env.AUTH0_AUDIENCE?.trim();

  if (!issuerBaseURL || !audience) {
    throw new Error("AUTH0_ISSUER_BASE_URL and AUTH0_AUDIENCE are required");
  }

  if (!isValidIssuerUrl(issuerBaseURL)) {
    throw new Error("AUTH0_ISSUER_BASE_URL must be a valid HTTPS URL");
  }

  try {
    authMiddleware = auth({
      issuerBaseURL,
      audience,
      tokenSigningAlg: "RS256",
    });
  } catch {
    throw new Error("Auth0 configuration is invalid");
  }
}

export function requireAuth(req, res, next) {
  if (!authMiddleware) {
    return next(createAuthError(500));
  }

  return authMiddleware(req, res, next);
}

export function requireUserAuth(req, res, next) {
  return requireAuth(req, res, (error) => {
    if (error) {
      return next(error);
    }

    const payload = req.auth?.payload;
    const userId = payload?.sub;

    if (typeof userId !== "string" || userId.trim().length === 0) {
      return next(createAuthError(401));
    }

    if (payload.gty === "client-credentials" || userId.endsWith("@clients")) {
      return next(createAuthError(403));
    }

    req.userId = userId;
    return next();
  });
}
