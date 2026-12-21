import { useEffect, useRef } from "react";

function DeleteResourceDialog({ resource, isDeleting, error, onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function handleCancel(event) {
    event.preventDefault();
    if (!isDeleting) {
      onCancelRef.current();
    }
  }

  return (
    <dialog
      aria-describedby="delete-resource-description"
      aria-labelledby="delete-resource-heading"
      className="m-auto max-h-[min(90dvh,36rem)] w-[calc(100%-1rem)] max-w-[calc(100%-1rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-0 text-heading shadow-2xl backdrop:bg-black/50 sm:w-[calc(100%-2rem)] sm:max-w-lg"
      onCancel={handleCancel}
      ref={dialogRef}
    >
      <div className="p-5 sm:p-7">
        <h2 className="wrap-break-word text-lg font-semibold" id="delete-resource-heading">
          Delete “{resource.title}”?
        </h2>
        <p
          className="mt-3 wrap-break-word text-sm leading-6 text-muted"
          id="delete-resource-description"
        >
          This resource will be permanently deleted. This action cannot be undone.
        </p>
        {error && (
          <p
            className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            disabled={isDeleting}
            onClick={onCancel}
            ref={cancelRef}
            type="button"
          >
            Cancel
          </button>
          <button
            className="min-h-11 rounded-xl bg-danger px-4 text-sm font-semibold text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70"
            disabled={isDeleting}
            onClick={onConfirm}
            type="button"
          >
            {isDeleting ? "Deleting…" : "Delete permanently"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default DeleteResourceDialog;
