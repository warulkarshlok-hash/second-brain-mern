import { useRef, useState } from "react";
import { BookOpen, Link, NotebookPen, Video } from "lucide-react";
import TagInput from "./TagInput.jsx";

const resourceTypes = [
  {
    value: "note",
    label: "Note",
    Icon: NotebookPen,
    saveLabel: "Save Note",
    savingLabel: "Saving note…",
  },
  {
    value: "bookmark",
    label: "Link / Profile",
    Icon: Link,
    saveLabel: "Save Link",
    savingLabel: "Saving link…",
  },
  {
    value: "article",
    label: "Article",
    Icon: BookOpen,
    saveLabel: "Save Article",
    savingLabel: "Saving article…",
  },
  {
    value: "youtube",
    label: "YouTube",
    Icon: Video,
    saveLabel: "Save Video",
    savingLabel: "Saving video…",
  },
];

const fieldClassName =
  "mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-heading outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:opacity-60";

function createInitialForm(initialType, resource) {
  return {
    type: resource?.type || initialType || "note",
    title: resource?.title || "",
    url: resource?.url || "",
    description: resource?.description || "",
    content: resource?.content || "",
    tags: resource?.tags || [],
    pendingTag: "",
    isFavourite: resource?.isFavourite || false,
    status: resource?.status || "inbox",
  };
}

function normalizeUrl(value) {
  const trimmed = value.trim();
  try {
    return new URL(trimmed).href;
  } catch {
    return trimmed;
  }
}

function isDirty(form, initialType, resource) {
  const initial = createInitialForm(initialType, resource);
  return Object.keys(initial).some((key) => {
    if (key === "tags") {
      return (
        form.tags.length !== initial.tags.length ||
        form.tags.some((tag, index) => tag !== initial.tags[index])
      );
    }
    if (key === "pendingTag") {
      return Boolean(form.pendingTag.trim());
    }
    if (key === "title" || key === "description") {
      return form[key].trim() !== initial[key].trim();
    }
    if (key === "url") {
      return normalizeUrl(form.url) !== normalizeUrl(initial.url);
    }
    return form[key] !== initial[key];
  });
}

function getTagsResult(tags, pendingTag) {
  const pending = pendingTag.trim().toLowerCase();
  if (!pending) {
    return { tags, error: null };
  }
  if (pending.length > 32) {
    return { tags, error: "Tags can contain up to 32 characters." };
  }
  if (tags.includes(pending)) {
    return { tags, error: "That tag has already been added." };
  }
  if (tags.length >= 10) {
    return { tags, error: "You can add up to 10 tags." };
  }
  return { tags: [...tags, pending], error: null };
}

function ResourceForm({
  initialType,
  initialResource,
  isSaving,
  onSubmit,
  onRequestClose,
  onDirtyChange,
}) {
  const editing = Boolean(initialResource);
  const [form, setForm] = useState(() => createInitialForm(initialType, initialResource));
  const [errors, setErrors] = useState({});
  const titleRef = useRef(null);
  const urlRef = useRef(null);
  const contentRef = useRef(null);
  const descriptionRef = useRef(null);
  const tagsRef = useRef(null);
  const activeType = resourceTypes.find(({ value }) => value === form.type) || resourceTypes[0];
  const ActiveTypeIcon = activeType.Icon;
  const formDirty = isDirty(form, initialType, initialResource);

  function updateField(key, value) {
    const next = { ...form, [key]: value };
    setForm(next);
    onDirtyChange(isDirty(next, initialType, initialResource));
    const field = key === "pendingTag" ? "tags" : key;
    setErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const nextErrors = { ...current };
      delete nextErrors[field];
      return nextErrors;
    });
  }

  function updateType(value) {
    const next = { ...form, type: value };
    setForm(next);
    onDirtyChange(isDirty(next, initialType, initialResource));
    setErrors({});
  }

  function updateTags(tags) {
    const next = { ...form, tags };
    setForm(next);
    onDirtyChange(isDirty(next, initialType, initialResource));
    setErrors((current) => {
      if (!current.tags) {
        return current;
      }
      const nextErrors = { ...current };
      delete nextErrors.tags;
      return nextErrors;
    });
  }

  function commitPendingTag() {
    const result = getTagsResult(form.tags, form.pendingTag);
    if (result.error) {
      setErrors((current) => ({ ...current, tags: result.error }));
      return;
    }
    if (result.tags !== form.tags) {
      const next = { ...form, tags: result.tags, pendingTag: "" };
      setForm(next);
      onDirtyChange(isDirty(next, initialType, initialResource));
      setErrors((current) => {
        if (!current.tags) {
          return current;
        }
        const nextErrors = { ...current };
        delete nextErrors.tags;
        return nextErrors;
      });
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    const tagResult = getTagsResult(form.tags, form.pendingTag);
    const trimmedTitle = form.title.trim();
    const trimmedDescription = form.description.trim();
    let parsedUrl;

    if ((form.type === "note" || editing) && !trimmedTitle) {
      nextErrors.title = form.type === "note" ? "Enter a title for your note." : "Enter a title.";
    } else if (trimmedTitle.length > 160) {
      nextErrors.title = "Titles can contain up to 160 characters.";
    }

    if (form.type === "note") {
      if (!form.content.trim()) {
        nextErrors.content = "Add some note content before saving.";
      }
      if (form.content.length > 20000) {
        nextErrors.content = "Note content can contain up to 20,000 characters.";
      }
    } else {
      try {
        parsedUrl = new URL(form.url.trim());
        if (
          !["http:", "https:"].includes(parsedUrl.protocol) ||
          parsedUrl.username ||
          parsedUrl.password
        ) {
          nextErrors.url = "Enter a valid HTTP or HTTPS URL.";
        }
      } catch {
        nextErrors.url = "Enter a valid HTTP or HTTPS URL.";
      }
    }

    if (trimmedDescription.length > 1000) {
      nextErrors.description = "Descriptions can contain up to 1,000 characters.";
    }
    if (tagResult.error) {
      nextErrors.tags = tagResult.error;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalidField = ["title", "url", "content", "description", "tags"].find(
        (field) => nextErrors[field],
      );
      const fieldRefs = {
        title: titleRef,
        url: urlRef,
        content: contentRef,
        description: descriptionRef,
        tags: tagsRef,
      };
      fieldRefs[firstInvalidField]?.current?.focus();
      return;
    }

    const resource = {};
    if (editing) {
      const initial = createInitialForm(initialType, initialResource);
      if (trimmedTitle !== initial.title.trim()) {
        resource.title = trimmedTitle;
      }
      if (form.type === "note") {
        if (form.content !== initial.content) {
          resource.content = form.content;
        }
      } else if (normalizeUrl(form.url) !== normalizeUrl(initial.url)) {
        resource.url = form.url.trim();
      }
      if (trimmedDescription !== initial.description.trim()) {
        resource.description = trimmedDescription || null;
      }
      if (
        tagResult.tags.length !== initial.tags.length ||
        tagResult.tags.some((tag, index) => tag !== initial.tags[index])
      ) {
        resource.tags = tagResult.tags;
      }
      if (form.isFavourite !== initial.isFavourite) {
        resource.isFavourite = form.isFavourite;
      }
      if (form.status !== initial.status) {
        resource.status = form.status;
      }
      if (Object.keys(resource).length === 0) {
        return;
      }
    } else {
      resource.type = form.type;
    }

    if (!editing && form.type === "note") {
      resource.title = trimmedTitle;
      resource.content = form.content;
    } else if (!editing) {
      resource.url = form.url.trim();
      if (trimmedTitle) {
        resource.title = trimmedTitle;
      }
    }

    if (!editing && trimmedDescription) {
      resource.description = trimmedDescription;
    }
    if (!editing && tagResult.tags.length > 0) {
      resource.tags = tagResult.tags;
    }
    if (!editing && form.isFavourite) {
      resource.isFavourite = true;
    }
    if (!editing && form.status === "organized") {
      resource.status = form.status;
    }

    onSubmit(resource);
  }

  const wordCount = form.content.trim().split(/\s+/).filter(Boolean).length;

  return (
    <form aria-busy={isSaving} noValidate onSubmit={handleSubmit}>
      <fieldset className="space-y-5" disabled={isSaving}>
        <legend className="sr-only">Resource details</legend>
        <fieldset>
          <legend className="text-sm font-medium text-heading">
            {editing ? "Resource type" : "Choose a resource type"}
          </legend>
          {editing ? (
            <p className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary bg-primary/10 px-3 text-sm font-medium text-primary">
              <ActiveTypeIcon size={16} aria-hidden="true" />
              {activeType.label}
            </p>
          ) : (
            <div className="mt-2 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
              {resourceTypes.map(({ value, label, Icon }) => (
                <label
                  className={`flex min-h-12 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-1.5 text-xs font-medium wrap-break-word transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary sm:gap-2 sm:px-2 sm:text-sm ${
                    form.type === value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-heading hover:border-primary/40"
                  }`}
                  key={value}
                >
                  <input
                    checked={form.type === value}
                    className="sr-only"
                    name="resource-type"
                    onChange={() => updateType(value)}
                    type="radio"
                    value={value}
                  />
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <div>
          <label className="text-sm font-medium text-heading" htmlFor="resource-title">
            Title{" "}
            {form.type === "note" || editing ? <span aria-hidden="true">*</span> : "(optional)"}
          </label>
          <input
            aria-describedby={errors.title ? "resource-title-error" : undefined}
            aria-invalid={Boolean(errors.title)}
            autoComplete="off"
            className={fieldClassName}
            id="resource-title"
            maxLength={160}
            onChange={(event) => updateField("title", event.target.value)}
            placeholder={
              form.type === "note"
                ? "Give your note a title"
                : editing
                  ? "Enter a title"
                  : "Leave blank to use the website domain"
            }
            ref={titleRef}
            required={form.type === "note" || editing}
            value={form.title}
          />
          {errors.title && (
            <p className="mt-1 text-xs text-danger" id="resource-title-error">
              {errors.title}
            </p>
          )}
        </div>

        {form.type !== "note" && (
          <div>
            <label className="text-sm font-medium text-heading" htmlFor="resource-url">
              URL <span aria-hidden="true">*</span>
            </label>
            <input
              aria-describedby={errors.url ? "resource-url-error" : undefined}
              aria-invalid={Boolean(errors.url)}
              autoComplete="url"
              className={fieldClassName}
              id="resource-url"
              onChange={(event) => updateField("url", event.target.value)}
              placeholder="https://example.com"
              ref={urlRef}
              required
              type="url"
              value={form.url}
            />
            {errors.url && (
              <p className="mt-1 text-xs text-danger" id="resource-url-error">
                {errors.url}
              </p>
            )}
          </div>
        )}

        {form.type === "note" && (
          <div>
            <label className="text-sm font-medium text-heading" htmlFor="resource-content">
              Note content <span aria-hidden="true">*</span>
            </label>
            <textarea
              aria-describedby={
                errors.content
                  ? "resource-content-count resource-content-error"
                  : "resource-content-count"
              }
              aria-invalid={Boolean(errors.content)}
              className={`${fieldClassName} min-h-56 resize-y leading-7`}
              id="resource-content"
              maxLength={20000}
              onChange={(event) => updateField("content", event.target.value)}
              placeholder="Write down what you want to remember"
              ref={contentRef}
              required
              value={form.content}
            />
            <p
              aria-live="polite"
              className="mt-1 flex justify-between gap-3 text-xs text-muted"
              id="resource-content-count"
            >
              <span>
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </span>
              <span>{form.content.length.toLocaleString()}/20,000 characters</span>
            </p>
            {errors.content && (
              <p className="mt-1 text-xs text-danger" id="resource-content-error">
                {errors.content}
              </p>
            )}
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-heading" htmlFor="resource-description">
            Description (optional)
          </label>
          <textarea
            aria-describedby={errors.description ? "resource-description-error" : undefined}
            aria-invalid={Boolean(errors.description)}
            className={`${fieldClassName} min-h-20 resize-y`}
            id="resource-description"
            maxLength={1000}
            onChange={(event) => updateField("description", event.target.value)}
            placeholder="Add a little context"
            ref={descriptionRef}
            value={form.description}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-danger" id="resource-description-error">
              {errors.description}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-heading" htmlFor="resource-tags">
            Tags (optional)
          </label>
          <TagInput
            error={errors.tags}
            errorId="resource-tags-error"
            id="resource-tags"
            onChange={updateTags}
            onCommit={commitPendingTag}
            onValueChange={(value) => updateField("pendingTag", value)}
            tags={form.tags}
            value={form.pendingTag}
            inputRef={tagsRef}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 text-sm text-heading">
            <input
              checked={form.isFavourite}
              className="h-4 w-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onChange={(event) => updateField("isFavourite", event.target.checked)}
              type="checkbox"
            />
            Add to favourites
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 text-sm text-heading">
            <span>Status</span>
            <select
              className="ml-auto min-h-8 max-w-36 rounded-lg border border-border bg-background px-2 text-sm text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onChange={(event) => updateField("status", event.target.value)}
              value={form.status}
            >
              <option value="inbox">Inbox</option>
              <option value="organized">Organized</option>
            </select>
          </label>
        </div>
      </fieldset>

      <footer className="sticky bottom-0 z-10 mt-6 flex flex-col-reverse gap-3 border-t border-border bg-surface px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60"
          disabled={isSaving}
          onClick={onRequestClose}
          type="button"
        >
          Cancel
        </button>
        <button
          aria-live="polite"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70"
          disabled={isSaving || (editing && !formDirty)}
          type="submit"
        >
          {isSaving
            ? editing
              ? "Saving changes…"
              : activeType.savingLabel
            : editing
              ? "Save Changes"
              : activeType.saveLabel}
        </button>
      </footer>
    </form>
  );
}

export default ResourceForm;
