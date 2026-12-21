import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { fetchResources, getResourceErrorMessage, getResourceViewKey } from "../api/resources.js";
import { resourceMatchesQuery } from "../utils/resourceQuery.js";

function useResources(userId, { type, view, page, q = "", tag = "", sort = "newest" }) {
  const { getAccessTokenSilently } = useAuth0();
  const requestRef = useRef({ id: 0, controller: null });
  const [state, setState] = useState({
    key: null,
    data: null,
    status: "loading",
    error: null,
    refreshing: false,
    revision: 0,
  });
  const keyForPage = useCallback(
    (requestedPage) =>
      getResourceViewKey(userId, { type, view, page: requestedPage, q, tag, sort }),
    [q, sort, tag, type, userId, view],
  );
  const currentKey = keyForPage(page);

  const requestPage = useCallback(
    async (requestedPage) => {
      requestRef.current.controller?.abort();
      const controller = new AbortController();
      const requestId = requestRef.current.id + 1;
      requestRef.current = { id: requestId, controller };

      try {
        const accessToken = await getAccessTokenSilently();
        if (controller.signal.aborted || requestRef.current.id !== requestId) {
          return null;
        }

        const data = await fetchResources(accessToken, {
          type,
          view,
          page: requestedPage,
          q,
          tag,
          sort,
          signal: controller.signal,
        });

        if (controller.signal.aborted || requestRef.current.id !== requestId) {
          return null;
        }

        return { requestId, key: keyForPage(requestedPage), data };
      } catch (error) {
        if (controller.signal.aborted || requestRef.current.id !== requestId) {
          return null;
        }

        return { requestId, key: keyForPage(requestedPage), error };
      } finally {
        if (requestRef.current.id === requestId) {
          requestRef.current.controller = null;
        }
      }
    },
    [getAccessTokenSilently, keyForPage, q, sort, tag, type, view],
  );

  useEffect(() => {
    let active = true;
    requestPage(page).then((result) => {
      if (!active || !result || requestRef.current.id !== result.requestId) {
        return;
      }

      if (result.error) {
        setState((current) => ({
          key: result.key,
          data: null,
          status: "error",
          error: getResourceErrorMessage(result.error),
          refreshing: false,
          revision: current.revision,
        }));
        return;
      }

      setState((current) => ({
        key: result.key,
        data: result.data,
        status: "ready",
        error: null,
        refreshing: false,
        revision: current.revision + 1,
      }));
    });

    return () => {
      active = false;
      requestRef.current.controller?.abort();
      requestRef.current.id += 1;
    };
  }, [page, requestPage]);

  const refresh = useCallback(
    async (requestedPage = page) => {
      const key = keyForPage(requestedPage);
      setState((current) => {
        const previousData = current.key === key ? current.data : null;
        return {
          key,
          data: previousData,
          status: previousData ? "ready" : "loading",
          error: null,
          refreshing: Boolean(previousData),
          revision: current.revision,
        };
      });

      const result = await requestPage(requestedPage);
      if (!result || requestRef.current.id !== result.requestId) {
        return false;
      }

      if (result.error) {
        const message = getResourceErrorMessage(result.error);
        setState((current) => ({
          key,
          data: current.key === key ? current.data : null,
          status: current.key === key && current.data ? "ready" : "error",
          error: message,
          refreshing: false,
          revision: current.revision,
        }));
        throw new Error(message, { cause: result.error });
      }

      if (requestRef.current.id !== result.requestId) {
        return false;
      }
      setState((current) => ({
        key,
        data: result.data,
        status: "ready",
        error: null,
        refreshing: false,
        revision: current.revision + 1,
      }));
      return true;
    },
    [keyForPage, page, requestPage],
  );
  const applyMutation = useCallback(
    ({ kind, resource, previous }) => {
      setState((current) => {
        if (current.key !== currentKey || !current.data) {
          return current;
        }
        const index = current.data.items.findIndex((item) => item._id === previous._id);
        if (index < 0) {
          return current;
        }

        const shouldRemove =
          kind === "deleted" || !resourceMatchesQuery(resource, { type, view, q, tag });
        const items = [...current.data.items];
        if (shouldRemove) {
          items.splice(index, 1);
        } else {
          items[index] = resource;
        }

        return {
          ...current,
          data: {
            ...current.data,
            items,
            total: shouldRemove ? Math.max(0, current.data.total - 1) : current.data.total,
          },
        };
      });
    },
    [currentKey, q, tag, type, view],
  );

  const currentState =
    state.key === currentKey
      ? state
      : {
          key: currentKey,
          data: null,
          status: "loading",
          error: null,
          refreshing: false,
          revision: state.revision,
        };

  return { ...currentState, applyMutation, refresh };
}

export default useResources;
