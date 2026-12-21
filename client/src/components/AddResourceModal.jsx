import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { X } from "lucide-react";
import { createResource, getResourceErrorMessage, updateResource } from "../api/resources.js";
import ResourceForm from "./ResourceForm.jsx";

function AddResourceModal({
  initialType,
  initialResource,
  onClose,
  onCreated,
  onEditEnd,
  onEditStart,
  onUpdated,
}) {
  const { getAccessTokenSilently } = useAuth0();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const onCreatedRef = useRef(onCreated);
  const onEditEndRef = useRef(onEditEnd);
  const onEditStartRef = useRef(onEditStart);
  const onUpdatedRef = useRef(onUpdated);
  const savingRef = useRef(false);
  const activeRef = useRef(true);
  const requestRef = useRef(null);
  const editLockHeldRef = useRef(false);
  const editFeedbackSequenceRef = useRef(null);
  const initialResourceRef = useRef(initialResource);
  const isDirtyRef = useRef(false);
  const wasConfirmingDiscardRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
    onCreatedRef.current = onCreated;
    onEditEndRef.current = onEditEnd;
    onEditStartRef.current = onEditStart;
    onUpdatedRef.current = onUpdated;
  }, [onClose, onCreated, onEditEnd, onEditStart, onUpdated]);

  useEffect(() => {
    initialResourceRef.current = initialResource;
  }, [initialResource]);

  const releaseEditLock = useCallback(() => {
    if (!editLockHeldRef.current) {
      return;
    }
    editLockHeldRef.current = false;
    onEditEndRef.current?.(initialResourceRef.current);
  }, []);

  useEffect(() => {
    if (wasConfirmingDiscardRef.current && !confirmDiscard) {
      closeButtonRef.current?.focus();
    }
    wasConfirmingDiscardRef.current = confirmDiscard;
  }, [confirmDiscard]);

  useEffect(() => {
    activeRef.current = true;
    const dialog = dialogRef.current;
    if (!dialog) {
      return () => {
        activeRef.current = false;
        requestRef.current?.abort();
        releaseEditLock();
      };
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    dialog.querySelector("input[type='radio']:checked")?.focus();
    return () => {
      activeRef.current = false;
      requestRef.current?.abort();
      releaseEditLock();
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [releaseEditLock]);

  function dismissModal() {
    if (savingRef.current) {
      return;
    }
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
    onCloseRef.current();
  }

  function requestClose() {
    if (savingRef.current) {
      return;
    }
    if (isDirtyRef.current) {
      setConfirmDiscard(true);
      return;
    }
    dismissModal();
  }

  async function handleSubmit(resourceData) {
    if (savingRef.current) {
      return;
    }

    if (initialResource) {
      const feedbackSequence = onEditStartRef.current?.(initialResource);
      if (feedbackSequence === false) {
        setError("Another action on this resource is still in progress. Please retry.");
        return;
      }
      editLockHeldRef.current = true;
      editFeedbackSequenceRef.current = feedbackSequence;
    }
    savingRef.current = true;
    setIsSaving(true);
    setError("");

    const controller = new AbortController();
    requestRef.current = controller;
    let resource;
    try {
      const accessToken = await getAccessTokenSilently();
      if (controller.signal.aborted) {
        return;
      }
      resource = initialResource
        ? await updateResource(accessToken, initialResource._id, resourceData, {
            signal: controller.signal,
          })
        : await createResource(accessToken, resourceData, { signal: controller.signal });
    } catch (requestError) {
      if (activeRef.current && requestError.name !== "AbortError") {
        setError(getResourceErrorMessage(requestError));
      }
      savingRef.current = false;
      releaseEditLock();
      if (activeRef.current) {
        requestRef.current = null;
        setIsSaving(false);
      }
      return;
    }

    if (!activeRef.current || controller.signal.aborted) {
      releaseEditLock();
      return;
    }

    releaseEditLock();
    requestRef.current = null;
    savingRef.current = false;
    isDirtyRef.current = false;
    setIsSaving(false);
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
    onCloseRef.current();
    if (initialResource) {
      await onUpdatedRef.current(resource, initialResource, editFeedbackSequenceRef.current);
    } else {
      await onCreatedRef.current(resource);
    }
  }

  function handleCancel(event) {
    event.preventDefault();
    if (confirmDiscard) {
      setConfirmDiscard(false);
      return;
    }
    requestClose();
  }

  return (
    <dialog
      aria-labelledby="add-resource-heading"
      className="m-auto max-h-[min(90dvh,52rem)] w-[calc(100%-1rem)] max-w-[calc(100%-1rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-0 text-heading shadow-2xl backdrop:bg-black/50 sm:w-[calc(100%-2rem)] sm:max-w-2xl"
      onCancel={handleCancel}
      ref={dialogRef}
    >
      <header className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-border bg-surface px-5 py-4 sm:px-7">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-heading" id="add-resource-heading">
            {initialResource ? "Edit resource" : "Add a resource"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {initialResource
              ? "Update the saved details in your personal library."
              : "Capture a note, link, article or video for your personal library."}
          </p>
        </div>
        <button
          aria-label="Close add resource dialog"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60"
          disabled={isSaving}
          onClick={requestClose}
          ref={closeButtonRef}
          type="button"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="px-5 py-5 sm:px-7 sm:py-6">
        {confirmDiscard && (
          <div
            aria-labelledby="discard-resource-heading"
            aria-live="polite"
            className="mb-5 rounded-xl border border-primary/30 bg-primary/5 p-4"
            role="group"
          >
            <h3 className="text-sm font-semibold text-heading" id="discard-resource-heading">
              Discard unsaved changes?
            </h3>
            <p className="mt-1 text-sm text-muted">
              Your resource details will be lost if you leave now.
            </p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                autoFocus
                className="min-h-10 rounded-lg border border-border px-3 text-sm font-medium text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={() => setConfirmDiscard(false)}
                type="button"
              >
                Keep editing
              </button>
              <button
                className="min-h-10 rounded-lg bg-danger px-3 text-sm font-semibold text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={dismissModal}
                type="button"
              >
                Discard changes
              </button>
            </div>
          </div>
        )}
        {error && (
          <p
            className="mb-5 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}
        <ResourceForm
          initialType={initialType}
          initialResource={initialResource}
          isSaving={isSaving}
          onDirtyChange={(dirty) => {
            isDirtyRef.current = dirty;
          }}
          onRequestClose={requestClose}
          onSubmit={handleSubmit}
        />
      </div>
    </dialog>
  );
}

export default AddResourceModal;
