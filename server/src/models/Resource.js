import mongoose from "mongoose";

const { Schema } = mongoose;

const resourceTypes = ["note", "bookmark", "article", "youtube"];

const normalizeTags = (tags) => {
  if (!Array.isArray(tags)) {
    return tags;
  }

  const normalizedTags = [];
  const seenTags = new Set();

  for (const tag of tags) {
    if (typeof tag !== "string") {
      continue;
    }

    const normalizedTag = tag.trim().toLowerCase();
    if (!normalizedTag || seenTags.has(normalizedTag)) {
      continue;
    }

    seenTags.add(normalizedTag);
    normalizedTags.push(normalizedTag);
  }

  return normalizedTags;
};

const isNonblank = (value) => typeof value === "string" && value.trim().length > 0;

const isHttpUrl = (value) => {
  if (typeof value !== "string") {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const isYouTubeVideoId = (value) => typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);

const resourceSchema = new Schema(
  {
    ownerId: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    type: {
      type: String,
      enum: resourceTypes,
      required: true,
      immutable: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: [1, "Title cannot be blank"],
      maxlength: [160, "Title cannot exceed 160 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    content: {
      type: String,

      required() {
        return this.type === "note";
      },

      maxlength: [20000, "Content cannot exceed 20000 characters"],

      validate: {
        validator(value) {
          return this.type !== "note" || isNonblank(value);
        },
        message: "Note content cannot be blank",
      },
    },
    url: {
      type: String,
      trim: true,
      required() {
        return this.type !== "note";
      },
      validate: [
        {
          validator(value) {
            if (this.type === "note") {
              return value === undefined;
            }

            return isHttpUrl(value);
          },
          message: "URL must be a valid HTTP or HTTPS URL",
        },
      ],
    },
    normalizedUrl: {
      type: String,
      trim: true,
      required() {
        return this.type !== "note";
      },
      validate: {
        validator(value) {
          if (this.type === "note") {
            return value === undefined;
          }

          return typeof value === "string" && value.length > 0;
        },
        message: "normalizedUrl must be omitted for notes",
      },
    },
    youtubeVideoId: {
      type: String,
      trim: true,
      required() {
        return this.type === "youtube";
      },
      validate: {
        validator(value) {
          if (this.type === "youtube") {
            return isYouTubeVideoId(value);
          }

          return value === undefined;
        },
        message: "youtubeVideoId must be a valid 11-character YouTube video ID",
      },
    },
    tags: {
      type: [String],
      default: [],
      required: true,
      castNonArrays: false,
      set: normalizeTags,

      validate: [
        {
          validator(tags) {
            return Array.isArray(tags) && tags.length <= 10;
          },
          message: "A resource cannot have more than 10 tags",
        },
        {
          validator(tags) {
            return (
              Array.isArray(tags) &&
              tags.every((tag) => typeof tag === "string" && tag.length > 0 && tag.length <= 32)
            );
          },
          message: "Each tag must contain between 1 and 32 characters",
        },
      ],
    },
    isFavourite: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["inbox", "organized"],
      default: "inbox",
    },
  },
  {
    timestamps: true,
  },
);

resourceSchema.index({ ownerId: 1, createdAt: -1, _id: -1 });
resourceSchema.index(
  { ownerId: 1, normalizedUrl: 1 },
  {
    unique: true,
    partialFilterExpression: {
      normalizedUrl: { $type: "string" },
    },
  },
);

const Resource = mongoose.models.Resource || mongoose.model("Resource", resourceSchema);

export default Resource;
