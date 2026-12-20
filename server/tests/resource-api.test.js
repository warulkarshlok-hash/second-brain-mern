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

async function createNote(userId, body = {}) {
  return request("/api/resources", {
    method: "POST",
    userId,
    body: { type: "note", title: "Test note", content: "Original content", ...body },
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
  const items = (await limited.json()).items;
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://example.com/list-b");
  assert.equal(items[0].ownerId, undefined);
  assert.equal(items[0].normalizedUrl, undefined);

  const allOwned = await request("/api/resources?limit=2", { userId: "auth0|list-a" });
  assert.deepEqual(
    (await allOwned.json()).items.map(({ url }) => url),
    ["https://example.com/list-b", "https://example.com/list-a"],
  );

  const maximumLimit = await request("/api/resources?limit=50", { userId: "auth0|list-a" });
  assert.equal(maximumLimit.status, 200);
  assert.equal((await maximumLimit.json()).items.length, 2);

  const empty = await request("/api/resources", { userId: "auth0|no-resources" });
  const emptyBody = await empty.json();
  assert.deepEqual(emptyBody.items, []);
  assert.deepEqual(
    {
      success: emptyBody.success,
      page: emptyBody.page,
      limit: emptyBody.limit,
      total: emptyBody.total,
    },
    { success: true, page: 1, limit: 20, total: 0 },
  );
});

for (const query of [
  "limit=0",
  "limit=-1",
  "limit=1.5",
  "limit=51",
  "limit=abc",
  "limit=1&limit=2",
  "q=first&q=second",
  "view=all&view=inbox",
  "page=0",
  "page=-1",
  "page=1.5",
  "page=9007199254740991&limit=50",
  "page=9007199254740992",
  `q=${"a".repeat(101)}`,
  "tag=%20",
  `tag=${"a".repeat(33)}`,
  "type=invalid",
  "view=archive",
  "sort=random",
  "q%5Bterm%5D=test",
  "type=note&type=bookmark",
]) {
  test(`rejects invalid listing query ${query.slice(0, 40)}`, async () => {
    const response = await request(`/api/resources?${query}`);
    assert.equal(response.status, 400);
  });
}

test("rejects unsupported list query parameters", async () => {
  const response = await request("/api/resources?unexpected=value");
  assert.equal(response.status, 400);
});

test("searches titles, descriptions, note content and article annotations case-insensitively", async () => {
  const ownerId = "auth0|search-fields-owner";
  const title = await createBookmark(ownerId, "https://example.com/search-title", "Sliding Window");
  const titleId = (await title.json()).resource._id;

  const description = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "bookmark",
      title: "Description field",
      description: "Important personal context",
      url: "https://example.com/search-description",
    },
  });
  const descriptionId = (await description.json()).resource._id;

  const note = await createNote(ownerId, { content: "Remember the Binary Search pattern" });
  const noteId = (await note.json()).resource._id;

  const article = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "article",
      title: "Article",
      content: "My interview annotations",
      url: "https://example.com/search-annotations",
    },
  });
  const articleId = (await article.json()).resource._id;

  for (const [phrase, expectedId] of [
    ["sliding window", titleId],
    ["PERSONAL CONTEXT", descriptionId],
    ["binary search", noteId],
    ["INTERVIEW ANNOTATIONS", articleId],
  ]) {
    const response = await request(`/api/resources?q=${encodeURIComponent(phrase)}`, {
      userId: ownerId,
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.total, 1);
    assert.equal(body.items[0]._id, expectedId);
  }
});

test("searches tags and treats regular-expression characters literally", async () => {
  const ownerId = "auth0|search-literal-owner";
  const matching = await createNote(ownerId, { title: "Programming guide", tags: ["c++"] });
  const matchingId = (await matching.json()).resource._id;
  await createNote(ownerId, { title: "C guide", tags: ["c"] });

  const byTag = await request("/api/resources?q=c%2B%2B", { userId: ownerId });
  assert.equal(byTag.status, 200);
  const body = await byTag.json();
  assert.equal(body.total, 1);
  assert.equal(body.items[0]._id, matchingId);
});

test("filters by type, exact normalized tag, inbox and favourites, including combinations", async () => {
  const ownerId = "auth0|search-filters-owner";
  const matching = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Sliding window video",
      url: "https://youtu.be/QwErTy123_9",
      tags: [" DSA "],
      isFavourite: true,
      status: "inbox",
    },
  });
  const matchingId = (await matching.json()).resource._id;

  await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Unorganized other tag",
      url: "https://youtu.be/AbCdEf_1234",
      tags: ["javascript"],
      isFavourite: true,
      status: "organized",
    },
  });
  await createNote(ownerId, { title: "Sliding window note", tags: ["dsa"] });

  const type = await request("/api/resources?type=youtube", { userId: ownerId });
  assert.equal((await type.json()).total, 2);
  const exactTag = await request("/api/resources?tag=%20DSA%20", { userId: ownerId });
  assert.equal((await exactTag.json()).total, 2);
  const exactNotPartial = await request("/api/resources?tag=java", { userId: ownerId });
  assert.equal((await exactNotPartial.json()).total, 0);

  const inbox = await request("/api/resources?view=inbox", { userId: ownerId });
  assert.equal((await inbox.json()).total, 2);
  const favourites = await request("/api/resources?view=favourites", { userId: ownerId });
  assert.equal((await favourites.json()).total, 2);

  const combined = await request(
    "/api/resources?q=sliding&type=youtube&tag=dsa&view=favourites&sort=newest&page=1&limit=20",
    { userId: ownerId },
  );
  assert.equal(combined.status, 200);
  const body = await combined.json();
  assert.equal(body.total, 1);
  assert.equal(body.items[0]._id, matchingId);
});

test("sorts newest and oldest with deterministic ID tie-breaking", async () => {
  const ownerId = "auth0|search-sort-owner";
  const first = await createBookmark(ownerId, "https://example.com/sort-first");
  const second = await createBookmark(ownerId, "https://example.com/sort-second");
  const third = await createBookmark(ownerId, "https://example.com/sort-third");
  const ids = [
    (await first.json()).resource._id,
    (await second.json()).resource._id,
    (await third.json()).resource._id,
  ];
  const sameTime = new Date("2026-01-01T00:00:00.000Z");
  await Resource.updateMany(
    { _id: { $in: ids } },
    { $set: { createdAt: sameTime } },
    { timestamps: false },
  );

  const newest = await request("/api/resources?sort=newest", { userId: ownerId });
  assert.deepEqual(
    (await newest.json()).items.map((item) => item._id),
    [...ids].sort().reverse(),
  );
  const oldest = await request("/api/resources?sort=oldest", { userId: ownerId });
  assert.deepEqual(
    (await oldest.json()).items.map((item) => item._id),
    [...ids].sort(),
  );
});

test("paginates with matching totals and returns empty results for later pages", async () => {
  const ownerId = "auth0|search-pagination-owner";
  for (let index = 0; index < 5; index += 1) {
    await createNote(ownerId, { title: `Pagination ${index}` });
  }

  const defaultPage = await request("/api/resources", { userId: ownerId });
  const defaultBody = await defaultPage.json();
  assert.deepEqual(
    { page: defaultBody.page, limit: defaultBody.limit, total: defaultBody.total },
    { page: 1, limit: 20, total: 5 },
  );

  const secondPage = await request("/api/resources?page=2&limit=2", { userId: ownerId });
  const secondBody = await secondPage.json();
  assert.equal(secondBody.items.length, 2);
  assert.equal(secondBody.total, 5);
  assert.equal(secondBody.page, 2);
  assert.equal(secondBody.limit, 2);

  const beyond = await request("/api/resources?page=4&limit=2", { userId: ownerId });
  const beyondBody = await beyond.json();
  assert.deepEqual(beyondBody.items, []);
  assert.equal(beyondBody.total, 5);

  const noMatches = await request("/api/resources?q=not%20present", { userId: ownerId });
  assert.equal((await noMatches.json()).total, 0);
  const emptyQuery = await request("/api/resources?q=%20%20", { userId: ownerId });
  assert.equal((await emptyQuery.json()).total, 5);
});

test("search results and totals are isolated to the authenticated user", async () => {
  const ownerId = "auth0|search-isolation-owner";
  await createNote(ownerId, { title: "Private search phrase" });
  await createNote("auth0|search-isolation-other", { title: "Private search phrase" });

  const response = await request("/api/resources?q=private%20search", { userId: ownerId });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.total, 1);
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0].ownerId, undefined);
  assert.equal(body.items[0].normalizedUrl, undefined);
  assert.equal(body.items[0].__v, undefined);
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

test("updates a resource partially and preserves omitted fields", async () => {
  const ownerId = "auth0|patch-preserve-owner";
  const created = await createNote(ownerId, {
    title: "Original title",
    description: "Keep this",
    tags: ["existing"],
    isFavourite: true,
    status: "organized",
  });
  const original = (await created.json()).resource;

  const response = await request(`/api/resources/${original._id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { title: "Updated title" },
  });

  assert.equal(response.status, 200);
  const updated = (await response.json()).resource;
  assert.equal(updated.title, "Updated title");
  assert.equal(updated.description, "Keep this");
  assert.equal(updated.content, "Original content");
  assert.deepEqual(updated.tags, ["existing"]);
  assert.equal(updated.isFavourite, true);
  assert.equal(updated.status, "organized");
  assert.equal(updated.ownerId, undefined);
  assert.equal(updated.__v, undefined);
});

test("toggles favourites and transitions between inbox and organized", async () => {
  const ownerId = "auth0|patch-state-owner";
  const created = await createNote(ownerId);
  const id = (await created.json()).resource._id;

  const organized = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { isFavourite: true, status: "organized" },
  });
  assert.equal(organized.status, 200);
  assert.equal((await organized.json()).resource.isFavourite, true);

  const inbox = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { isFavourite: false, status: "inbox" },
  });
  assert.equal(inbox.status, 200);
  const updated = (await inbox.json()).resource;
  assert.equal(updated.isFavourite, false);
  assert.equal(updated.status, "inbox");
});

test("normalizes tags and allows clearing optional description and tags", async () => {
  const ownerId = "auth0|patch-clear-owner";
  const created = await createNote(ownerId, {
    description: "Optional",
    tags: ["Old"],
  });
  const id = (await created.json()).resource._id;

  const normalized = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { tags: ["  Systems ", "systems", "AI"] },
  });
  assert.equal(normalized.status, 200);
  assert.deepEqual((await normalized.json()).resource.tags, ["systems", "ai"]);

  const cleared = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { description: null, tags: [] },
  });
  assert.equal(cleared.status, 200);
  const updated = (await cleared.json()).resource;
  assert.equal(updated.description, undefined);
  assert.deepEqual(updated.tags, []);
});

test("updates link URLs and derives a fresh normalized comparison key", async () => {
  const ownerId = "auth0|patch-url-owner";
  const created = await createBookmark(ownerId, "https://example.com/old?utm_source=old");
  const id = (await created.json()).resource._id;
  const newUrl = "https://Example.com/New?topic=systems&utm_campaign=update";

  const response = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { url: newUrl },
  });
  assert.equal(response.status, 200);
  const updated = (await response.json()).resource;
  assert.equal(updated.url, newUrl);
  assert.equal(updated.normalizedUrl, undefined);

  const stored = await Resource.findById(id);
  assert.equal(stored.normalizedUrl, "https://example.com/New?topic=systems");
});

test("recalculates the YouTube video ID and canonical URL on update", async () => {
  const ownerId = "auth0|patch-youtube-owner";
  const created = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Video",
      url: "https://youtu.be/QwErTy123_9",
    },
  });
  const id = (await created.json()).resource._id;

  const response = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { url: "https://youtube.com/shorts/AbCdEf_1234?t=20" },
  });
  assert.equal(response.status, 200);
  const updated = (await response.json()).resource;
  assert.equal(updated.youtubeVideoId, "AbCdEf_1234");
  assert.equal(
    (await Resource.findById(id)).normalizedUrl,
    "https://www.youtube.com/watch?v=AbCdEf_1234",
  );
});

test("rejects duplicate URL updates and leaves the resource unchanged", async () => {
  const ownerId = "auth0|patch-duplicate-owner";
  await createBookmark(ownerId, "https://example.com/taken-by-edit");
  const created = await createBookmark(ownerId, "https://example.com/original-before-edit");
  const original = (await created.json()).resource;

  const response = await request(`/api/resources/${original._id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { url: "https://example.com/taken-by-edit" },
  });

  assert.equal(response.status, 409);
  const stored = await Resource.findById(original._id);
  assert.equal(stored.url, "https://example.com/original-before-edit");
  assert.equal(stored.normalizedUrl, "https://example.com/original-before-edit");
});

test("failed validation leaves the saved resource unchanged", async () => {
  const ownerId = "auth0|patch-validation-owner";
  const created = await createNote(ownerId, { title: "Stable title" });
  const original = (await created.json()).resource;

  const response = await request(`/api/resources/${original._id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { content: "   ", title: "Changed title" },
  });
  assert.equal(response.status, 400);

  const stored = await Resource.findById(original._id);
  assert.equal(stored.title, "Stable title");
  assert.equal(stored.content, "Original content");
});

test("rejects an invalid replacement URL without changing the saved URL", async () => {
  const ownerId = "auth0|patch-invalid-url-owner";
  const created = await createBookmark(ownerId, "https://example.com/valid-before-edit");
  const id = (await created.json()).resource._id;

  const response = await request(`/api/resources/${id}`, {
    method: "PATCH",
    userId: ownerId,
    body: { url: "javascript:alert(1)" },
  });
  assert.equal(response.status, 400);
  assert.equal((await Resource.findById(id)).url, "https://example.com/valid-before-edit");
});

for (const [label, body] of [
  ["empty patch", {}],
  ["immutable type", { type: "bookmark" }],
  ["owner ID", { ownerId: "auth0|other" }],
  ["normalized URL", { normalizedUrl: "https://forged.example/" }],
  ["unknown field", { unsupported: true }],
  ["invalid field type", { isFavourite: "true" }],
  ["inappropriate null", { title: null }],
  ["invalid note URL", { url: "https://example.com/" }],
  ["invalid note content", { content: "" }],
]) {
  test(`rejects ${label} during resource update`, async () => {
    const ownerId = `auth0|patch-reject-${label.replaceAll(" ", "-")}`;
    const created = await createNote(ownerId);
    const id = (await created.json()).resource._id;
    const response = await request(`/api/resources/${id}`, {
      method: "PATCH",
      userId: ownerId,
      body,
    });
    assert.equal(response.status, 400);
    assert.equal((await Resource.findById(id)).content, "Original content");
  });
}

test("requires authentication for PATCH and DELETE", async () => {
  const created = await createNote("auth0|patch-auth-owner");
  const id = (await created.json()).resource._id;

  const patch = await fetch(`${apiUrl}/api/resources/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "No token" }),
  });
  assert.equal(patch.status, 401);

  const deletion = await fetch(`${apiUrl}/api/resources/${id}`, { method: "DELETE" });
  assert.equal(deletion.status, 401);
});

test("another user cannot update or delete a resource by its known ID", async () => {
  const ownerId = "auth0|patch-private-owner";
  const created = await createNote(ownerId, { title: "Private original" });
  const original = (await created.json()).resource;

  const patch = await request(`/api/resources/${original._id}`, {
    method: "PATCH",
    userId: "auth0|patch-private-attacker",
    body: { title: "Unauthorized edit" },
  });
  assert.equal(patch.status, 404);

  const deletion = await request(`/api/resources/${original._id}`, {
    method: "DELETE",
    userId: "auth0|patch-private-attacker",
  });
  assert.equal(deletion.status, 404);

  const unchanged = await request(`/api/resources/${original._id}`, { userId: ownerId });
  assert.equal(unchanged.status, 200);
  assert.equal((await unchanged.json()).resource.title, "Private original");
});

test("returns 400 for malformed update and delete IDs and 404 for missing IDs", async () => {
  const malformedPatch = await request("/api/resources/not-an-object-id", {
    method: "PATCH",
    body: { title: "No resource" },
  });
  assert.equal(malformedPatch.status, 400);
  const malformedDelete = await request("/api/resources/not-an-object-id", { method: "DELETE" });
  assert.equal(malformedDelete.status, 400);

  const absentPatch = await request("/api/resources/64b64c7b2f3a4b5c6d7e8f90", {
    method: "PATCH",
    body: { title: "No resource" },
  });
  assert.equal(absentPatch.status, 404);
  const absentDelete = await request("/api/resources/64b64c7b2f3a4b5c6d7e8f90", {
    method: "DELETE",
  });
  assert.equal(absentDelete.status, 404);
});

test("deletes with an empty 204 response, returns 404 on repeat, and allows URL recreation", async () => {
  const ownerId = "auth0|delete-recreate-owner";
  const url = "https://example.com/deleted-then-recreated";
  const created = await createBookmark(ownerId, url);
  const id = (await created.json()).resource._id;

  const deletion = await request(`/api/resources/${id}`, { method: "DELETE", userId: ownerId });
  assert.equal(deletion.status, 204);
  assert.equal(await deletion.text(), "");

  const repeated = await request(`/api/resources/${id}`, { method: "DELETE", userId: ownerId });
  assert.equal(repeated.status, 404);

  const recreated = await createBookmark(ownerId, url);
  assert.equal(recreated.status, 201);
});

test("creates URL-only bookmarks for ordinary sites and public profiles", async () => {
  const ownerId = "auth0|quick-capture-bookmark";
  for (const url of [
    "https://example.com/quick-capture",
    "https://github.com/example/profile",
    "https://www.linkedin.com/in/example/",
  ]) {
    const response = await request("/api/resources", {
      method: "POST",
      userId: ownerId,
      body: { url },
    });
    assert.equal(response.status, 201);
    const resource = (await response.json()).resource;
    assert.equal(resource.type, "bookmark");
    assert.equal(resource.url, url);
    assert.equal(resource.title, new URL(url).hostname);
    assert.equal(resource.status, "inbox");
    assert.equal(resource.isFavourite, false);
    assert.deepEqual(resource.tags, []);
  }
});

test("automatically recognizes supported YouTube videos and preserves canonical duplicate handling", async () => {
  const ownerId = "auth0|quick-capture-youtube";
  const firstUrl = "https://m.youtube.com/watch?v=QwErTy123_9&t=60";
  const first = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: { url: firstUrl },
  });
  assert.equal(first.status, 201);
  const resource = (await first.json()).resource;
  assert.equal(resource.type, "youtube");
  assert.equal(resource.youtubeVideoId, "QwErTy123_9");
  assert.equal(resource.url, firstUrl);
  assert.equal(resource.title, "m.youtube.com");
  assert.equal(resource.status, "inbox");
  assert.equal(resource.isFavourite, false);
  assert.deepEqual(resource.tags, []);

  const duplicate = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: { url: "https://youtu.be/QwErTy123_9?si=shared" },
  });
  assert.equal(duplicate.status, 409);

  const anotherOwner = await request("/api/resources", {
    method: "POST",
    userId: "auth0|quick-capture-youtube-other",
    body: { url: "https://youtube.com/shorts/QwErTy123_9" },
  });
  assert.equal(anotherOwner.status, 201);
});

test("manual and automatic YouTube creation share the same video comparison key", async () => {
  const ownerId = "auth0|quick-capture-manual-youtube";
  const manual = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Manually selected video",
      url: "https://www.youtube.com/watch?v=AbCdEf_1234&t=30",
    },
  });
  assert.equal(manual.status, 201);

  const automatic = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: { url: "https://youtu.be/AbCdEf_1234?utm_source=share" },
  });
  assert.equal(automatic.status, 409);
});

test("treats YouTube channel links and unrelated youtube-named domains as bookmarks", async () => {
  const ownerId = "auth0|quick-capture-channels";
  for (const url of [
    "https://www.youtube.com/@example",
    "https://youtube-learning.example/resources",
  ]) {
    const response = await request("/api/resources", {
      method: "POST",
      userId: ownerId,
      body: { url },
    });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).resource.type, "bookmark");
  }
});

test("rejects malformed URL-only captures, attempted invalid YouTube videos and empty requests", async () => {
  for (const body of [
    { url: "not a URL" },
    { url: "https://youtube.com/watch" },
    { url: "https://youtube.com/watch?v=short" },
    { url: "https://youtu.be/invalid!" },
    {},
  ]) {
    const response = await request("/api/resources", { method: "POST", body });
    assert.equal(response.status, 400);
  }
});

test("preserves explicit resource type choices and rejects invalid explicit types", async () => {
  const ownerId = "auth0|quick-capture-explicit";
  const bookmarkUrl = "https://youtube.com/watch?v=QwErTy123_9";
  const bookmark = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: { type: "bookmark", url: bookmarkUrl },
  });
  assert.equal(bookmark.status, 201);
  assert.equal((await bookmark.json()).resource.type, "bookmark");

  const article = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: { type: "article", url: "https://example.com/explicit-article" },
  });
  assert.equal(article.status, 201);
  assert.equal((await article.json()).resource.type, "article");

  const invalidType = await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: { type: "video", url: "https://example.com/invalid-type" },
  });
  assert.equal(invalidType.status, 400);
});

test("URL-only creation rejects client-supplied protected fields", async () => {
  const response = await request("/api/resources", {
    method: "POST",
    body: {
      url: "https://example.com/protected-capture",
      ownerId: "auth0|forged",
      normalizedUrl: "https://forged.example/",
      youtubeVideoId: "forged-video",
      __v: 10,
    },
  });
  assert.equal(response.status, 400);
});

test("dashboard requires authentication and returns zero counts for a new user", async () => {
  const unauthenticated = await fetch(`${apiUrl}/api/dashboard/stats`);
  assert.equal(unauthenticated.status, 401);

  const response = await request("/api/dashboard/stats", {
    userId: "auth0|dashboard-empty",
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    stats: {
      total: 0,
      notes: 0,
      bookmarks: 0,
      articles: 0,
      youtube: 0,
      inbox: 0,
      favourites: 0,
    },
    recentResources: [],
  });
});

test("dashboard counts each type, inbox and favourites for only the authenticated owner", async () => {
  const ownerId = "auth0|dashboard-counts";
  await createNote(ownerId, { title: "Dashboard note" });
  await createBookmark(ownerId, "https://example.com/dashboard-bookmark");
  await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "article",
      title: "Dashboard article",
      url: "https://example.com/dashboard-article",
      status: "organized",
      isFavourite: true,
    },
  });
  await request("/api/resources", {
    method: "POST",
    userId: ownerId,
    body: {
      type: "youtube",
      title: "Dashboard video",
      url: "https://youtu.be/QwErTy123_9",
      isFavourite: true,
    },
  });
  await createNote("auth0|dashboard-counts-other", { title: "Other owner's note" });

  const response = await request("/api/dashboard/stats", { userId: ownerId });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.stats, {
    total: 4,
    notes: 1,
    bookmarks: 1,
    articles: 1,
    youtube: 1,
    inbox: 3,
    favourites: 2,
  });
  assert.equal(body.recentResources.length, 4);
  assert.ok(body.recentResources.every((resource) => resource.ownerId === undefined));
  assert.ok(body.recentResources.every((resource) => resource.normalizedUrl === undefined));
  assert.ok(body.recentResources.every((resource) => resource.__v === undefined));
});

test("dashboard limits recent resources to five and sorts equal timestamps by descending ID", async () => {
  const ownerId = "auth0|dashboard-recent";
  const created = [];
  for (let index = 0; index < 7; index += 1) {
    const response = await createNote(ownerId, { title: `Recent ${index}` });
    created.push((await response.json()).resource);
  }
  const ids = created.map(({ _id }) => _id);
  await Resource.updateMany(
    { _id: { $in: ids } },
    { $set: { createdAt: new Date("2026-01-01T00:00:00.000Z") } },
    { timestamps: false },
  );

  const response = await request("/api/dashboard/stats", { userId: ownerId });
  const body = await response.json();
  assert.equal(body.stats.total, 7);
  assert.equal(body.recentResources.length, 5);
  assert.deepEqual(
    body.recentResources.map(({ _id }) => _id),
    [...ids].sort().reverse().slice(0, 5),
  );
});

test("dashboard counts reflect resource edits and deletions", async () => {
  const ownerId = "auth0|dashboard-changes";
  const note = await createNote(ownerId, { title: "Change counts" });
  const noteId = (await note.json()).resource._id;
  const bookmark = await createBookmark(ownerId, "https://example.com/dashboard-delete");
  const bookmarkId = (await bookmark.json()).resource._id;

  const edited = await request(`/api/resources/${noteId}`, {
    method: "PATCH",
    userId: ownerId,
    body: { isFavourite: true, status: "organized" },
  });
  assert.equal(edited.status, 200);

  const beforeDelete = await request("/api/dashboard/stats", { userId: ownerId });
  assert.deepEqual((await beforeDelete.json()).stats, {
    total: 2,
    notes: 1,
    bookmarks: 1,
    articles: 0,
    youtube: 0,
    inbox: 1,
    favourites: 1,
  });

  const deletion = await request(`/api/resources/${bookmarkId}`, {
    method: "DELETE",
    userId: ownerId,
  });
  assert.equal(deletion.status, 204);
  const afterDelete = await request("/api/dashboard/stats", { userId: ownerId });
  assert.deepEqual((await afterDelete.json()).stats, {
    total: 1,
    notes: 1,
    bookmarks: 0,
    articles: 0,
    youtube: 0,
    inbox: 0,
    favourites: 1,
  });
});
