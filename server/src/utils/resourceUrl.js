const youtubeHostnames = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);
const trackingParameterNames = new Set(["fbclid", "gclid"]);

export class ResourceUrlError extends TypeError {
  constructor(message, options) {
    super(message, options);
    this.name = "ResourceUrlError";
  }
}

function parseHttpUrl(input) {
  if (typeof input !== "string" || input.trim().length === 0) {
    throw new ResourceUrlError("URL must be a nonblank HTTP or HTTPS URL");
  }

  const originalUrl = input.trim();
  let parsedUrl;

  try {
    parsedUrl = new URL(originalUrl);
  } catch (cause) {
    throw new ResourceUrlError("URL must be a valid absolute HTTP or HTTPS URL", { cause });
  }

  if (
    (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") ||
    !parsedUrl.hostname ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new ResourceUrlError("URL must be a valid HTTP or HTTPS URL without credentials");
  }

  return { originalUrl, parsedUrl };
}

function removeTrackingParameters(url) {
  const parts = url.search.slice(1).split("&");

  const kept = parts.filter((part) => {
    const [name] = new URLSearchParams(part).keys();
    const key = name?.toLowerCase() ?? "";

    return !key.startsWith("utm_") && !trackingParameterNames.has(key);
  });

  if (kept.length !== parts.length) {
    url.search = kept.join("&");
  }

  return url;
}

function getYouTubeVideoId(url) {
  const hostname = url.hostname.toLowerCase();
  if (!youtubeHostnames.has(hostname)) {
    throw new ResourceUrlError("Unsupported YouTube hostname");
  }

  let videoId = null;
  if (hostname === "youtu.be") {
    const pathSegments = url.pathname.split("/").filter(Boolean);
    videoId = pathSegments.length === 1 ? pathSegments[0] : null;
  } else if (url.pathname === "/watch") {
    videoId = url.searchParams.get("v");
  } else {
    const match = url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/);
    videoId = match?.[1] || null;
  }

  if (videoId === null) {
    throw new ResourceUrlError("YouTube resource URL must identify a supported video");
  }

  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    throw new ResourceUrlError("YouTube video ID must contain exactly 11 valid characters");
  }

  return videoId;
}

export function inferResourceType(input) {
  const { parsedUrl } = parseHttpUrl(input);
  const hostname = parsedUrl.hostname.toLowerCase();

  if (!youtubeHostnames.has(hostname)) {
    return "bookmark";
  }

  const isShortLink = hostname === "youtu.be" && parsedUrl.pathname !== "/";
  const isVideoRoute =
    parsedUrl.pathname === "/watch" || /^\/(?:shorts|embed)(?:\/|$)/.test(parsedUrl.pathname);

  if (!isShortLink && !isVideoRoute) {
    return "bookmark";
  }

  getYouTubeVideoId(parsedUrl);
  return "youtube";
}

export function normalizeResourceUrl(input) {
  const { parsedUrl } = parseHttpUrl(input);
  return removeTrackingParameters(new URL(parsedUrl)).toString();
}

export function processResourceUrl(type, input) {
  if (type === "note") {
    return {};
  }

  if (!["bookmark", "article", "youtube"].includes(type)) {
    throw new ResourceUrlError("Unsupported resource type");
  }

  const { originalUrl, parsedUrl } = parseHttpUrl(input);

  if (type !== "youtube") {
    return {
      url: originalUrl,
      normalizedUrl: normalizeResourceUrl(originalUrl),
    };
  }

  const youtubeVideoId = getYouTubeVideoId(parsedUrl);

  return {
    url: originalUrl,
    normalizedUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
    youtubeVideoId,
  };
}
