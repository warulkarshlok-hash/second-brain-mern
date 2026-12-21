import { useEffect, useRef } from "react";
import { X } from "lucide-react";

function NoteReadingDialog({ resource, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    dialog.querySelector("button")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function handleCancel(event) {
    event.preventDefault();
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
    closeRef.current();
  }

  return (
    <dialog
      aria-labelledby="note-reading-heading"
      className="m-auto max-h-[min(90dvh,52rem)] w-[calc(100%-1rem)] max-w-[calc(100%-1rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-0 text-heading shadow-2xl backdrop:bg-black/50 sm:w-[calc(100%-2rem)] sm:max-w-2xl"
      onCancel={handleCancel}
      ref={dialogRef}
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-surface px-5 py-4 sm:px-8">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-resource-note">Note</p>
          <h2
            className="mt-1 wrap-break-word text-xl font-semibold leading-7 text-heading"
            id="note-reading-heading"
          >
            {resource.title}
          </h2>
        </div>
        <button
          aria-label="Close note"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={handleCancel}
          type="button"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="px-5 py-6 sm:px-8 sm:py-8">
        {resource.description && (
          <p className="mb-6 border-l-2 border-resource-note pl-4 text-sm italic leading-6 text-muted">
            {resource.description}
          </p>
        )}
        <div className="mx-auto max-w-prose whitespace-pre-wrap wrap-break-word text-base leading-8 text-heading">
          {resource.content}
        </div>
        {resource.tags?.length > 0 && (
          <ul aria-label="Tags" className="mt-8 flex flex-wrap gap-2 border-t border-border pt-5">
            {resource.tags.map((tag) => (
              <li
                className="max-w-full wrap-break-word rounded-full border border-border px-2.5 py-1 text-xs text-muted"
                key={tag}
              >
                {tag}
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

export default NoteReadingDialog;
