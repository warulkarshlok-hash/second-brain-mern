import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { generateKeyPairSync, sign } from "node:crypto";
import app from "../src/app.js";
import { validateAuthConfig } from "../src/middleware/auth.js";

const issuer = process.env.AUTH0_ISSUER_BASE_URL;
const audience = process.env.AUTH0_AUDIENCE;
const privateKey = process.env.AUTH_TEST_PRIVATE_KEY;
const jwks = JSON.parse(process.env.AUTH_TEST_JWKS || '{"keys":[]}');
let apiServer;
let apiUrl;

before(async () => {
  assert.ok(issuer, "test runner must configure a local HTTPS issuer");
  assert.ok(audience, "test runner must configure an audience");
  assert.ok(privateKey, "test runner must provide an ephemeral signing key");
  validateAuthConfig();

  apiServer = createServer(app);
  await new Promise((resolve) => apiServer.listen(0, "127.0.0.1", resolve));
  apiUrl = `http://127.0.0.1:${apiServer.address().port}`;
});

after(async () => {
  if (apiServer) {
    await new Promise((resolve, reject) => {
      apiServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function createToken(claims = {}, key = privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = {
    alg: "RS256",
    typ: "JWT",
    kid: jwks.keys[0]?.kid,
  };
  const payload = {
    iss: issuer,
    aud: audience,
    sub: "auth0|test-user",
    iat: now,
    exp: now + 300,
    ...claims,
  };
  const encoded = [header, payload].map((part) =>
    Buffer.from(JSON.stringify(part)).toString("base64url"),
  );
  const input = encoded.join(".");
  const signature = sign("RSA-SHA256", Buffer.from(input), key).toString("base64url");
  return `${input}.${signature}`;
}

async function request(path, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  return fetch(`${apiUrl}${path}`, { headers });
}

function assertSafeAuthenticationError(response, body, sensitiveValue) {
  assert.equal(response.status, 401);
  assert.match(response.headers.get("www-authenticate"), /^Bearer\b/);
  assert.deepEqual(body, {
    success: false,
    message: "Invalid or missing access token",
  });
  assert.equal(JSON.stringify(body).includes(sensitiveValue), false);
  assert.equal(JSON.stringify(body).includes("stack"), false);
}

test("actual JWT verification: local issuer exposes discovery metadata and JWKS", async () => {
  const discovery = await fetch(new URL(".well-known/openid-configuration", issuer));
  assert.equal(discovery.status, 200);
  const metadata = await discovery.json();
  assert.equal(metadata.issuer, issuer);

  const response = await fetch(metadata.jwks_uri);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), jwks);
});

test("public health endpoint returns 200 without authentication", async () => {
  const response = await request("/api/health");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
});

test("missing access token returns 401", async () => {
  const response = await request("/api/auth/me");
  assertSafeAuthenticationError(response, await response.json(), "missing-token");
});

test("invalid access token returns 401 without leaking the token", async () => {
  const secretMarker = "token-secret-marker";
  const response = await request("/api/auth/me", `invalid.${secretMarker}`);
  assertSafeAuthenticationError(response, await response.json(), secretMarker);
});

test("actual JWT verification: expired token returns 401", async () => {
  const expiredToken = createToken({ exp: Math.floor(Date.now() / 1000) - 60 });
  const response = await request("/api/auth/me", expiredToken);
  assertSafeAuthenticationError(response, await response.json(), expiredToken);
});

test("actual JWT verification: incorrect audience returns 401", async () => {
  const token = createToken({ aud: "https://wrong-audience.test" });
  const response = await request("/api/auth/me", token);
  assertSafeAuthenticationError(response, await response.json(), token);
});

test("actual JWT verification: incorrect issuer returns 401", async () => {
  const token = createToken({ iss: "https://wrong-issuer.test/" });
  const response = await request("/api/auth/me", token);
  assertSafeAuthenticationError(response, await response.json(), token);
});

test("actual JWT verification: valid user token returns its verified subject", async () => {
  const response = await request("/api/auth/me", createToken({ sub: "auth0|verified-user" }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    userId: "auth0|verified-user",
  });
});

test("actual JWT verification: signature from a different key returns 401", async () => {
  const otherKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({
    format: "pem",
    type: "pkcs8",
  });

  const token = createToken({ sub: "auth0|forged-user" }, otherKey);
  const response = await request("/api/auth/me", token);
  assertSafeAuthenticationError(response, await response.json(), token);
});

test("actual JWT verification: machine-to-machine gty is rejected with 403", async () => {
  const response = await request(
    "/api/auth/me",
    createToken({ gty: "client-credentials", sub: "machine-id" }),
  );
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { success: false, message: "Forbidden" });
});

test("actual JWT verification: @clients subject is rejected without gty", async () => {
  const response = await request("/api/auth/me", createToken({ sub: "machine@clients" }));
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { success: false, message: "Forbidden" });
});

for (const [label, sub] of [
  ["missing", undefined],
  ["blank", " \t\n"],
  ["non-string", 123],
]) {
  test(`actual JWT verification: ${label} subject is rejected with 401`, async () => {
    const token = createToken({ sub });
    const response = await request("/api/auth/me", token);
    assertSafeAuthenticationError(response, await response.json(), token);
  });
}

test("configuration validation rejects missing Auth0 settings without echoing values", () => {
  const previousIssuer = process.env.AUTH0_ISSUER_BASE_URL;
  const previousAudience = process.env.AUTH0_AUDIENCE;

  try {
    delete process.env.AUTH0_ISSUER_BASE_URL;
    delete process.env.AUTH0_AUDIENCE;
    assert.throws(validateAuthConfig, (error) => {
      assert.match(error.message, /AUTH0_ISSUER_BASE_URL and AUTH0_AUDIENCE are required/);
      assert.equal(error.message.includes(privateKey), false);
      return true;
    });
  } finally {
    if (previousIssuer === undefined) {
      delete process.env.AUTH0_ISSUER_BASE_URL;
    } else {
      process.env.AUTH0_ISSUER_BASE_URL = previousIssuer;
    }

    if (previousAudience === undefined) {
      delete process.env.AUTH0_AUDIENCE;
    } else {
      process.env.AUTH0_AUDIENCE = previousAudience;
    }

    validateAuthConfig();
  }
});

for (const invalidIssuer of ["not-a-url", "http://insecure.example.test/"]) {
  test(`configuration validation rejects insecure or malformed issuer: ${invalidIssuer}`, () => {
    const previousIssuer = process.env.AUTH0_ISSUER_BASE_URL;

    try {
      process.env.AUTH0_ISSUER_BASE_URL = invalidIssuer;
      assert.throws(validateAuthConfig, /AUTH0_ISSUER_BASE_URL must be a valid HTTPS URL/);
    } finally {
      if (previousIssuer === undefined) {
        delete process.env.AUTH0_ISSUER_BASE_URL;
      } else {
        process.env.AUTH0_ISSUER_BASE_URL = previousIssuer;
      }

      validateAuthConfig();
    }
  });
}

test("unknown routes continue returning 404", async () => {
  const response = await request("/api/not-a-route");
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Route not found",
  });
});
