import { X } from "lucide-react";

function TagInput({
  tags,
  value,
  error,
  onChange,
  onValueChange,
  onCommit,
  disabled = false,
  id,
  errorId,
  inputRef,
}) {
  const describedBy = error ? `${id}-hint ${errorId}` : `${id}-hint`;

  return (
    <div>
      <div className="flex min-h-12 min-w-0 flex-wrap items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-primary">
        {tags.map((tag) => (
          <span
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-heading"
            key={tag}
          >
            <span className="max-w-40 wrap-break-word">{tag}</span>
            <button
              aria-label={`Remove ${tag} tag`}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-heading focus-visible:outline-2 focus-visible:outline-primary"
              disabled={disabled}
              onClick={() => onChange(tags.filter((currentTag) => currentTag !== tag))}
              type="button"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          className="min-w-0 flex-1 basis-24 bg-transparent py-1 text-sm text-heading outline-none placeholder:text-muted disabled:opacity-60"
          disabled={disabled}
          id={id}
          maxLength={64}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.nativeEvent.isComposing &&
              event.nativeEvent.keyCode !== 229
            ) {
              event.preventDefault();
              onCommit();
            }
          }}
          placeholder={tags.length ? "Add another tag" : "Type a tag and press Enter"}
          ref={inputRef}
          value={value}
        />
      </div>
      <p className="mt-1.5 text-xs text-muted" id={`${id}-hint`}>
        {tags.length}/10 tags · 32 characters max
      </p>
      {error && (
        <p className="mt-1 text-xs text-danger" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default TagInput;
