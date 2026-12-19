import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import Resource from "../src/models/Resource.js";

// Use a disposable local process. Never load .env or connect to Atlas.
let mongo;
before(async () => {
  mongo = await MongoMemoryServer.create({
    binary: { version: "7.0.24" },
    instance: { args: process.platform === "win32" ? [] : ["--nounixsocket"] },
  });
  await mongoose.connect(mongo.getUri("resource_tests"));
  await Resource.init();
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    await mongo?.stop();
  }
});

function link(ownerId, path) {
  const url = "https://example.com/" + path;
  return { ownerId, type: "bookmark", title: path, url, normalizedUrl: url };
}

test("the listing index includes the owner, creation time and tie breaker", async () => {
  const indexes = await Resource.collection.indexes();
  const listing = indexes.find(({ key }) => key.createdAt === -1);
  assert.deepEqual(Object.entries(listing.key), [
    ["ownerId", 1],
    ["createdAt", -1],
    ["_id", -1],
  ]);
});

test("one owner can save two notes without URLs", async () => {
  const note = { ownerId: "notes", type: "note", title: "Review", content: "Stacks" };
  await Resource.create(note);
  await Resource.create({ ...note, content: "Queues" });
  assert.equal(await Resource.countDocuments({ ownerId: "notes" }), 2);
});

test("one owner cannot save a duplicate comparison key", async () => {
  const item = link("one", "revision");
  await Resource.create(item);
  await assert.rejects(Resource.create({ ...item, url: item.url + "#intro" }), { code: 11000 });
});

test("two owners can save the same URL", async () => {
  const a = await Resource.create(link("alice", "shared"));
  const b = await Resource.create(link("bob", "shared"));
  assert.equal(a.normalizedUrl, b.normalizedUrl);
  assert.notEqual(a.ownerId, b.ownerId);
});

test("editing a bookmark cannot create a duplicate", async () => {
  const existing = link("editor", "first");
  await Resource.create(existing);
  const other = await Resource.create(link("editor", "second"));
  other.url = existing.url;
  other.normalizedUrl = existing.normalizedUrl;
  await assert.rejects(other.save(), { code: 11000 });
});
