import { sign } from "node:crypto";

const issuer = process.env.AUTH0_ISSUER_BASE_URL;
const audience = process.env.AUTH0_AUDIENCE;
const privateKey = process.env.AUTH_TEST_PRIVATE_KEY;
const jwks = JSON.parse(process.env.AUTH_TEST_JWKS || '{"keys":[]}');

export function createToken(claims = {}, key = privateKey) {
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
