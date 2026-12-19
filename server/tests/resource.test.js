import assert from "node:assert/strict";
import { test } from "node:test";
import Resource from "../src/models/Resource.js";

const note = { ownerId: "student", type: "note", title: "Revision", content: "Line 1\nLine 2" };
const profile = "https://github.com/example";
const bookmark = {
  ownerId: "student",
  type: "bookmark",
  title: "GitHub",
  url: profile,
  normalizedUrl: profile,
};
const videoId = "aB_012345-9";
const videoUrl = "https://www.youtube.com/watch?v=" + videoId;
const video = {
  ...bookmark,
  type: "youtube",
  title: "Sorting",
  url: videoUrl,
  normalizedUrl: videoUrl,
  youtubeVideoId: videoId,
};

test("notes preserve line breaks and start in the inbox", async () => {
  const item = new Resource(note);
  await item.validate();
  assert.equal(item.content, note.content);
  assert.equal(item.status, "inbox");
  assert.equal(item.isFavourite, false);
  assert.equal(item.normalizedUrl, undefined);
});

test("a profile is a bookmark with trimmed, unique, lowercase tags", async () => {
  const item = new Resource({ ...bookmark, tags: [" Profile ", "PROFILE", "", "GitHub"] });
  await item.validate();
  assert.deepEqual([...item.tags], ["profile", "github"]);
});

test("articles accept personal annotations", async () => {
  await new Resource({ ...bookmark, type: "article", content: "Read chapter 3" }).validate();
});

test("videos accept a valid ID", async () => {
  await new Resource(video).validate();
});

const invalidCases = [
  ["missing note content", note, "content", undefined],
  ["empty note", note, "content", ""],
  ["whitespace-only note", note, "content", "  \n "],
  ["oversized note", note, "content", "x".repeat(20001)],
  ["missing owner", note, "ownerId", undefined],
  ["blank title", note, "title", "  "],
  ["long title", note, "title", "x".repeat(161)],
  ["unsupported type", bookmark, "type", "profile"],
  ["invalid status", note, "status", "deleted"],
  ["URL field on a note", note, "url", profile],
  ["normalized URL on a note", note, "normalizedUrl", profile],
  ["missing bookmark URL", bookmark, "url", undefined],
  ["non-HTTP link", bookmark, "url", "ftp://example.com"],
  ["missing comparison key", bookmark, "normalizedUrl", undefined],
  ["video ID on a bookmark", bookmark, "youtubeVideoId", videoId],
  ["missing video ID", video, "youtubeVideoId", undefined],
  ["malformed video ID", video, "youtubeVideoId", "short"],
  ["scalar tags", note, "tags", "dsa"],
  ["oversized tag", note, "tags", ["x".repeat(33)]],
  ["too many tags", note, "tags", Array.from({ length: 11 }, (_, i) => "tag" + i)],
];

for (const [name, base, field, value] of invalidCases) {
  test("rejects " + name, async () => {
    const item = new Resource({ ...base, [field]: value });
    await assert.rejects(item.validate(), (error) => {
      assert.equal(error.name, "ValidationError");
      assert.ok(error.errors[field], "Expected a validation error on " + field);
      return true;
    });
  });
}
