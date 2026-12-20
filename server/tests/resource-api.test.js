import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import app from "../src/app.js";
import { validateAuthConfig } from "../src/middleware/auth.js";
import Resource from "../src/models/Resource.js";
import { createToken } from "./helpers/auth.js";

let mongo;
let apiServer;
let apiUrl;

before(async () => {
  validateAuthConfig();
  mongo = await MongoMemoryServer.create({
    binary: { version: "7.0.24" },
    instance: { args: process.platform === "win32" ? [] : ["--nounixsocket"] },
  });
  await mongoose.connect(mongo.getUri("resource_api_tests"));
  await Resource.init();

  apiServer = createServer(app);
  await new Promise((resolve) => apiServer.listen(0, "127.0.0.1", resolve));
  apiUrl = `http://127.0.0.1:${apiServer.address().port}`;
});

after(async () => {
  try {
    if (apiServer) {
      await new Promise((resolve, reject) => {
        apiServer.close((error) => (error ? reject(error) : resolve()));
      });
    }
  } finally {
    try {
      await mongoose.disconnect();
    } finally {
      await mongo?.stop();
    }
  }
});

async function request(path, { userId = "auth0|resource-test", body, method = "GET" } = {}) {
  const options = {
    method,
    headers: {
      Authorization: `Bearer ${createToken({ sub: userId })}`,
      Accept: "application/json",
    },
  };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  return fetch(`${apiUrl}${path}`, options);
}

async function createBookmark(userId, url, title = "Reference") {
  return request("/api/resources", {
    method: "POST",
    userId,
    body: { type: "bookmark", title, url },
  });
}

test("resource endpoints require a verified user access token", async () => {
  const response = await fetch(`${apiUrl}/api/resources`, { method: "POST" });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Invalid or missing access token",
  });
});

test("listing resources without authentication returns 401", async () => {
  const response = await fetch(`${apiUrl}/api/resources`);
  assert.equal(response.status, 401);
});

test("retrieving a resource without authentication returns 401", async () => {
  const response = await fetch(`${apiUrl}/api/resources/64b64c7b2f3a4b5c6d7e8f90`);
  assert.equal(response.status, 401);
});

test("creates a note without a URL and omits internal fields", async () => {
  const response = await request("/api/resources", {
    method: "POST",
    body: { type: "note", title: "Study plan", content: "Line one\nLine two" },
  });

  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.resource.content, "Line one\nLine two");
  assert.equal(body.resource.status, "inbox");
  assert.equal(body.resource.isFavourite, false);
  assert.equal(body.resource.url, undefined);
  assert.equal(body.resource.normalizedUrl, undefined);
  assert.equal(body.resource.ownerId, undefined);
  assert.equal(body.resource.__v, undefined);
});

test("rejects URL fields supplied for notes", async () => {
  const response = await request("/api/resources", {
    method: "POST",
    body: {
      type: "note",
      title: "Not a link",
      content: "Text",
      url: "https://example.com/",
    },
  });

  assert.equal(response.status, 400);
});

test("creates bookmarks and derives a fallback title from the hostname", async () => {
  const url = "https://github.com/example/profile";
  const response = await request("/api/resources", {
    method: "POST",
    body: { type: "bookmark", url },
  });

  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.resource.title, "github.com");
  assert.equal(body.resource.url, url);
  assert.equal(body.resource.normalizedUrl, undefined);
});

test("creates articles and YouTube resources with server-derived fields", async () => {
  const article = await request("/api/resources", {
    method: "POST",
    body: {
      type: "article",
      title: "Reading",
      url: "https://example.com/read",
      content: "Personal notes",
    },
  });
  assert.equal(article.status, 201);

  const video = await request("/api/resources", {
    method: "POST",
    body: {
      type: "youtube",
      title: "Video",
      url: "https://youtu.be/aB_012345-9?t=40&utm_source=share",
    },
  });
  assert.equal(video.status, 201);
  const resource = (await video.json()).resource;
  assert.equal(resource.youtubeVideoId, "aB_012345-9");
  assert.equal(resource.normalizedUrl, undefined);
});

for (const [label, body] of [
  ["unexpected protected field", { type: "note", title: "T", content: "C", ownerId: "other" }],
  ["non-string title", { type: "note", title: 12, content: "C" }],
  ["non-string description", { type: "note", title: "T", content: "C", description: false }],
  ["non-string content", { type: "note", title: "T", content: { value: "C" } }],
  ["non-string URL", { type: "bookmark", title: "T", url: 42 }],
  ["invalid URL", { type: "bookmark", title: "T", url: "javascript:alert(1)" }],
  [
    "non-string tags",
    { type: "bookmark", title: "T", url: "https://example.com", tags: ["ok", 1] },
  ],
  ["non-boolean favourite", { type: "note", title: "T", content: "C", isFavourite: "true" }],
  ["non-string status", { type: "note", title: "T", content: "C", status: false }],
  ["unsupported status", { type: "note", title: "T", content: "C", status: "archived" }],
  ["unsupported resource type", { type: "profile", title: "T", url: "https://example.com" }],
  ["missing note body", { type: "note", title: "T" }],
  ["missing URL", { type: "bookmark", title: "T" }],
]) {
  test(`rejects ${label} without coercion`, async () => {
    const response = await request("/api/resources", { method: "POST", body });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).success, false);
  });
}

test("rejects client-supplied URL comparison and YouTube ID fields", async () => {
  const response = await request("/api/resources", {
    method: "POST",
    body: {
      type: "bookmark",
      title: "Link",
      url: "https://example.com",
      normalizedUrl: "https://forged.example/",
      youtubeVideoId: "forged-video",
    },
  });
  assert.equal(response.status, 400);
});

test("maps owner-scoped unique-index conflicts to 409 and permits another owner", async () => {
  const url = "https://example.com/shared-resource";
  const first = await createBookmark("auth0|duplicate-owner", url);
  assert.equal(first.status, 201);

  const duplicate = await createBookmark("auth0|duplicate-owner", url, "Different title");
  assert.equal(duplicate.status, 409);
  assert.deepEqual(await duplicate.json(), {
    success: false,
    message: "A resource with this URL already exists",
  });

  const otherOwner = await createBookmark("auth0|different-owner", url);
  assert.equal(otherOwner.status, 201);
});

test("equivalent bookmark URLs that differ by tracking parameters conflict per owner", async () => {
  const ownerId = "auth0|tracking-duplicate-owner";
  const first = await createBookmark(
    ownerId,
    "https://example.com/article?topic=systems&utm_source=mail",
  );
  assert.equal(first.status, 201);

  const second = await createBookmark(
    ownerId,
    "https://example.com/article?topic=systems&fbclid=tracking-click",
  );
  assert.equal(second.status, 409);
});

test("YouTube URL formats for the same video conflict per owner", async () => {
  const ownerId = "auth0|youtube-duplicate-owner";
  const first = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Video",
      url: "https://www.youtube.com/watch?v=QwErTy123_9&t=30",
    },
  });
  assert.equal(first.status, 201);

  const second = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Same video",
      url: "https://youtu.be/QwErTy123_9?si=share",
    },
  });
  assert.equal(second.status, 409);
});

test("allows multiple notes without URLs for the same owner", async () => {
  for (const content of ["First note", "Second note"]) {
    const response = await request("/api/resources", {
      method: "POST",
      body: { type: "note", title: "Note", content },
    });
    assert.equal(response.status, 201);
  }
});

test("lists only the authenticated user's resources and accepts a bounded limit", async () => {
  await createBookmark("auth0|list-a", "https://example.com/list-a");
  await createBookmark("auth0|list-a", "https://example.com/list-b");
  await createBookmark("auth0|list-b", "https://example.com/other");

  const limited = await request("/api/resources?limit=1", { userId: "auth0|list-a" });
  assert.equal(limited.status, 200);
  const items = (await limited.json()).resources;
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://example.com/list-b");
  assert.equal(items[0].ownerId, undefined);
  assert.equal(items[0].normalizedUrl, undefined);

  const allOwned = await request("/api/resources?limit=2", { userId: "auth0|list-a" });
  assert.deepEqual(
    (await allOwned.json()).resources.map(({ url }) => url),
    ["https://example.com/list-b", "https://example.com/list-a"],
  );

  const maximumLimit = await request("/api/resources?limit=50", { userId: "auth0|list-a" });
  assert.equal(maximumLimit.status, 200);
  assert.equal((await maximumLimit.json()).resources.length, 2);

  const empty = await request("/api/resources", { userId: "auth0|no-resources" });
  assert.deepEqual((await empty.json()).resources, []);
});

for (const limit of ["0", "-1", "1.5", "51", "1&limit=2", "abc"]) {
  test(`rejects invalid listing limit ${limit}`, async () => {
    const response = await request(`/api/resources?limit=${limit}`);
    assert.equal(response.status, 400);
  });
}

test("rejects unsupported list query parameters", async () => {
  const response = await request("/api/resources?type=note");
  assert.equal(response.status, 400);
});

test("retrieves a resource owned by the authenticated user", async () => {
  const created = await createBookmark("auth0|read-owner", "https://example.com/readable");
  const resourceId = (await created.json()).resource._id;
  const response = await request(`/api/resources/${resourceId}`, {
    userId: "auth0|read-owner",
  });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).resource._id, resourceId);
});

test("a known resource ID cannot be retrieved by another user", async () => {
  const created = await createBookmark("auth0|private-owner", "https://example.com/private");
  const resourceId = (await created.json()).resource._id;
  const response = await request(`/api/resources/${resourceId}`, {
    userId: "auth0|unauthorized-reader",
  });

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Resource not found",
  });
});

test("returns 400 for malformed ObjectIds and 404 for absent valid IDs", async () => {
  const malformed = await request("/api/resources/not-an-object-id");
  assert.equal(malformed.status, 400);

  const absent = await request("/api/resources/64b64c7b2f3a4b5c6d7e8f90");
  assert.equal(absent.status, 404);
});
