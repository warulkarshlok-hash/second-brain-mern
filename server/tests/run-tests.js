import { spawn } from "node:child_process";
import { generateKeyPairSync, sign } from "node:crypto";
import { createServer } from "node:https";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

function der(tag, value) {
  const content = Buffer.isBuffer(value) ? value : Buffer.from(value);
  let length;

  if (content.length < 128) {
    length = Buffer.from([content.length]);
  } else {
    const bytes = [];
    for (let remaining = content.length; remaining > 0; remaining >>= 8) {
      bytes.unshift(remaining & 0xff);
    }
    length = Buffer.from([0x80 | bytes.length, ...bytes]);
  }

  return Buffer.concat([Buffer.from([tag]), length, content]);
}

function sequence(...values) {
  return der(0x30, Buffer.concat(values));
}

function oid(value) {
  const parts = value.split(".").map(Number);
  const encoded = [parts[0] * 40 + parts[1]];

  for (const part of parts.slice(2)) {
    const bytes = [part & 0x7f];
    let remaining = Math.floor(part / 128);

    while (remaining > 0) {
      bytes.unshift((remaining & 0x7f) | 0x80);
      remaining = Math.floor(remaining / 128);
    }

    encoded.push(...bytes);
  }

  return der(0x06, Buffer.from(encoded));
}

function commonName(name) {
  return sequence(der(0x31, sequence(oid("2.5.4.3"), der(0x0c, name))));
}

function extension(identifier, value, critical = false) {
  return sequence(
    oid(identifier),
    ...(critical ? [der(0x01, Buffer.from([0xff]))] : []),
    der(0x04, value),
  );
}

function makeCertificate({
  subject,
  issuer,
  publicKey,
  signingKey,
  serial,
  isCertificateAuthority,
}) {
  const algorithm = sequence(oid("1.2.840.113549.1.1.11"), der(0x05, Buffer.alloc(0)));
  const extensions = isCertificateAuthority
    ? [
        extension("2.5.29.19", sequence(der(0x01, Buffer.from([0xff]))), true),
        extension("2.5.29.15", der(0x03, Buffer.from([0x01, 0x06])), true),
      ]
    : [
        extension(
          "2.5.29.17",
          sequence(der(0x82, Buffer.from("localhost")), der(0x87, Buffer.from([127, 0, 0, 1]))),
        ),
        extension("2.5.29.37", sequence(oid("1.3.6.1.5.5.7.3.1"))),
      ];

  const tbsCertificate = sequence(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.from([serial])),
    algorithm,
    issuer,
    sequence(der(0x17, Buffer.from("200101000000Z")), der(0x17, Buffer.from("491231235959Z"))),
    subject,
    publicKey.export({ format: "der", type: "spki" }),
    der(0xa3, sequence(...extensions)),
  );
  const signature = sign("RSA-SHA256", tbsCertificate, signingKey);

  return sequence(
    tbsCertificate,
    algorithm,
    der(0x03, Buffer.concat([Buffer.from([0]), signature])),
  );
}

function pem(label, value) {
  const encoded = value
    .toString("base64")
    .match(/.{1,64}/g)
    .join("\n");
  return `-----BEGIN ${label}-----\n${encoded}\n-----END ${label}-----\n`;
}

function createTestCertificates() {
  const caKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const issuerKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const caName = commonName("Second Brain Test CA");
  const caCertificate = makeCertificate({
    subject: caName,
    issuer: caName,
    publicKey: caKeys.publicKey,
    signingKey: caKeys.privateKey,
    serial: 1,
    isCertificateAuthority: true,
  });
  const issuerCertificate = makeCertificate({
    subject: commonName("localhost"),
    issuer: caName,
    publicKey: issuerKeys.publicKey,
    signingKey: caKeys.privateKey,
    serial: 2,
    isCertificateAuthority: false,
  });

  return {
    caCertificate: pem("CERTIFICATE", caCertificate),
    issuerCertificate: pem("CERTIFICATE", issuerCertificate),
    issuerKey: issuerKeys.privateKey.export({ format: "pem", type: "pkcs8" }),
  };
}

function createSigningKey() {
  const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = keys.publicKey.export({ format: "jwk" });

  return {
    privateKey: keys.privateKey.export({ format: "pem", type: "pkcs8" }),
    jwk: {
      kty: jwk.kty,
      n: jwk.n,
      e: jwk.e,
      use: "sig",
      alg: "RS256",
      kid: "auth-test-key",
    },
  };
}

const certificates = createTestCertificates();
const signingKey = createSigningKey();
const temporaryDirectory = await mkdtemp(path.join(tmpdir(), "second-brain-auth-tests-"));
const caPath = path.join(temporaryDirectory, "test-ca.pem");
await writeFile(caPath, certificates.caCertificate, { encoding: "utf8" });

let issuerUrl;
const jwks = { keys: [signingKey.jwk] };
const issuer = createServer(
  {
    key: certificates.issuerKey,
    cert: certificates.issuerCertificate,
  },
  (req, res) => {
    res.setHeader("Content-Type", "application/json");

    if (req.url === "/.well-known/openid-configuration") {
      res.end(
        JSON.stringify({
          issuer: issuerUrl,
          jwks_uri: `${issuerUrl}.well-known/jwks.json`,
          id_token_signing_alg_values_supported: ["RS256"],
        }),
      );
      return;
    }

    if (req.url === "/.well-known/jwks.json") {
      res.end(JSON.stringify(jwks));
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: "not_found" }));
  },
);

try {
  await new Promise((resolve, reject) => {
    issuer.once("error", reject);
    issuer.listen(0, "127.0.0.1", resolve);
  });

  const { port } = issuer.address();
  issuerUrl = `https://127.0.0.1:${port}/`;
  const serverDirectory = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const child = spawn(process.execPath, ["--test", "tests/*.test.js"], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      AUTH0_ISSUER_BASE_URL: issuerUrl,
      AUTH0_AUDIENCE: "https://api.secondbrain.test",
      AUTH_TEST_PRIVATE_KEY: signingKey.privateKey,
      AUTH_TEST_JWKS: JSON.stringify(jwks),
      NODE_EXTRA_CA_CERTS: caPath,
    },
    stdio: "inherit",
  });

  const exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      resolve(code ?? (signal ? 1 : 0));
    });
  });

  process.exitCode = exitCode;
} finally {
  await new Promise((resolve) => issuer.close(resolve));
  await rm(temporaryDirectory, { recursive: true, force: true });
}
