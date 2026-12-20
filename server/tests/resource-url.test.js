import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inferResourceType,
  normalizeResourceUrl,
  processResourceUrl,
} from "../src/utils/resourceUrl.js";

test("valid HTTP and HTTPS URLs are trimmed and retained for opening", () => {
  const http = processResourceUrl("bookmark", "  http://Example.com:80/  ");
  const https = processResourceUrl("article", " https://Example.com:443/ ");

  assert.equal(http.url, "http://Example.com:80/");
  assert.equal(http.normalizedUrl, "http://example.com/");
  assert.equal(https.url, "https://Example.com:443/");
  assert.equal(https.normalizedUrl, "https://example.com/");
  assert.notEqual(http.normalizedUrl, https.normalizedUrl);
});

for (const invalidUrl of [
  "",
  "   ",
  "/relative/path",
  "https://",
  "ftp://example.com/resource",
  "https://user:password@example.com/",
]) {
  test(`rejects invalid URL ${JSON.stringify(invalidUrl)}`, () => {
    assert.throws(() => processResourceUrl("bookmark", invalidUrl), TypeError);
  });
}

test("valid public profile links remain ordinary bookmarks", () => {
  const profiles = [
    "https://github.com/example",
    "https://www.linkedin.com/in/example/",
    "https://portfolio.example/about",
    "https://social.example/@person",
  ];

  for (const url of profiles) {
    assert.equal(processResourceUrl("bookmark", url).url, url);
  }

  assert.throws(() => processResourceUrl("youtube", "https://youtube.com/@channel"), TypeError);
});

test("normalization removes common tracking parameters but preserves meaningful queries", () => {
  const result = normalizeResourceUrl(
    "https://example.com/watch?utm_source=newsletter&fbclid=click&gclid=ad&id=7&lang=en",
  );

  assert.equal(result, "https://example.com/watch?id=7&lang=en");
});

test("normalization preserves path case and meaningful fragments", () => {
  assert.equal(
    normalizeResourceUrl("https://Example.com/Docs/Guide/#/Settings?tab=profile"),
    "https://example.com/Docs/Guide/#/Settings?tab=profile",
  );
  assert.notEqual(
    normalizeResourceUrl("https://example.com/Docs/Guide"),
    normalizeResourceUrl("https://example.com/docs/guide"),
  );
});

test("normalization preserves meaningful trailing slashes outside the root path", () => {
  assert.equal(normalizeResourceUrl("https://example.com/path/"), "https://example.com/path/");
  assert.notEqual(
    normalizeResourceUrl("https://example.com/path"),
    normalizeResourceUrl("https://example.com/path/"),
  );
});

const youtubeFormats = [
  `https://youtube.com/watch?v=${"aB_012345-9"}&t=90&utm_source=test`,
  `https://www.youtube.com/watch?v=${"aB_012345-9"}&feature=share`,
  `https://youtu.be/${"aB_012345-9"}?t=90&fbclid=tracking`,
  `https://youtube.com/shorts/${"aB_012345-9"}?si=share-id`,
  `https://youtube.com/embed/${"aB_012345-9"}?start=20`,
  `https://m.youtube.com/watch?v=${"aB_012345-9"}&t=120`,
];

test("supported YouTube formats return a shared canonical comparison URL", () => {
  const results = youtubeFormats.map((url) => processResourceUrl("youtube", url));

  for (const result of results) {
    assert.equal(result.youtubeVideoId, "aB_012345-9");
    assert.equal(result.normalizedUrl, "https://www.youtube.com/watch?v=aB_012345-9");
  }

  assert.equal(new Set(results.map(({ normalizedUrl }) => normalizedUrl)).size, 1);
  assert.equal(results[0].url, youtubeFormats[0]);
});

for (const invalidUrl of [
  "https://youtube.example.com/watch?v=aB_012345-9",
  "https://notyoutube.com/watch?v=aB_012345-9",
  "https://youtube.com.evil.test/watch?v=aB_012345-9",
  "https://youtube.com/watch?v=short",
  "https://youtu.be/too-long-video-id",
  "https://youtube.com/shorts/invalid!",
]) {
  test(`rejects invalid YouTube video URL ${invalidUrl}`, () => {
    assert.throws(() => processResourceUrl("youtube", invalidUrl), TypeError);
  });
}

test("a YouTube channel link remains valid as a bookmark", () => {
  const result = processResourceUrl("bookmark", "https://www.youtube.com/@example");
  assert.equal(result.url, "https://www.youtube.com/@example");
  assert.equal(result.youtubeVideoId, undefined);
});

test("infers YouTube videos from supported formats and bookmarks for profiles and other sites", () => {
  for (const url of youtubeFormats) {
    assert.equal(inferResourceType(url), "youtube");
  }

  for (const url of [
    "https://github.com/example",
    "https://www.linkedin.com/in/example/",
    "https://www.youtube.com/@channel",
    "https://youtube-learning.example/resources",
    "https://youtu.be/",
  ]) {
    assert.equal(inferResourceType(url), "bookmark");
  }
});

for (const url of [
  "https://youtube.com/watch",
  "https://youtube.com/watch?v=short",
  "https://youtube.com/shorts/invalid!",
  "https://youtube.com/embed/too-long-video-id",
  "https://youtu.be/invalid!",
]) {
  test(`rejects malformed attempted YouTube video URL during inference: ${url}`, () => {
    assert.throws(() => inferResourceType(url), TypeError);
  });
}

test("normalization is deterministic and idempotent", () => {
  const input = "https://EXAMPLE.com:443/Path/?utm_campaign=x&q=term#section";
  const normalized = normalizeResourceUrl(input);
  assert.equal(normalizeResourceUrl(normalized), normalized);
});

test("tracking removal preserves existing query encoding", () => {
  const original = "https://example.com/?q=hello%20world";
  const tracked = `${original}&utm_source=newsletter`;

  assert.equal(normalizeResourceUrl(original), normalizeResourceUrl(tracked));
});
