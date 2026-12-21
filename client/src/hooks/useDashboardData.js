import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { fetchDashboard, getDashboardErrorMessage } from "../api/dashboard.js";

function useDashboardData(userId) {
  const { getAccessTokenSilently } = useAuth0();
  const requestRef = useRef({ id: 0, controller: null });
  const [state, setState] = useState({
    ownerId: userId,
    data: null,
    status: "loading",
    refreshing: false,
    error: null,
  });

  const requestDashboard = useCallback(async () => {
    requestRef.current.controller?.abort();
    const controller = new AbortController();
    const requestId = requestRef.current.id + 1;
    requestRef.current = { id: requestId, controller };

    try {
      const accessToken = await getAccessTokenSilently();
      if (controller.signal.aborted || requestRef.current.id !== requestId) {
        return null;
      }

      const data = await fetchDashboard(accessToken, { signal: controller.signal });

      if (requestRef.current.id !== requestId || controller.signal.aborted) {
        return null;
      }

      return { requestId, data };
    } catch (error) {
      if (controller.signal.aborted || requestRef.current.id !== requestId) {
        return null;
      }

      return { requestId, error };
    } finally {
      if (requestRef.current.id === requestId) {
        requestRef.current.controller = null;
      }
    }
  }, [getAccessTokenSilently]);

  const refresh = useCallback(async () => {
    setState((current) => {
      const currentData = current.ownerId === userId ? current.data : null;
      return {
        ownerId: userId,
        data: currentData,
        status: currentData ? "ready" : "loading",
        refreshing: Boolean(currentData),
        error: null,
      };
    });

    const result = await requestDashboard();
    if (!result || requestRef.current.id !== result.requestId) {
      return false;
    }

    if (result.error) {
      const message = getDashboardErrorMessage(result.error);
      setState((current) => {
        if (requestRef.current.id !== result.requestId) {
          return current;
        }

        const currentData = current.ownerId === userId ? current.data : null;
        return {
          ownerId: userId,
          data: currentData,
          status: currentData ? "ready" : "error",
          refreshing: false,
          error: message,
        };
      });
      throw new Error(message, { cause: result.error });
    }

    setState((current) =>
      requestRef.current.id === result.requestId
        ? { ownerId: userId, data: result.data, status: "ready", refreshing: false, error: null }
        : current,
    );
    return true;
  }, [requestDashboard, userId]);
  const applyMutation = useCallback(
    ({ kind, resource, previous }) => {
      setState((current) => {
        if (current.ownerId !== userId || !current.data) {
          return current;
        }

        const stats = { ...current.data.stats };
        const resourceCountKey = {
          note: "notes",
          bookmark: "bookmarks",
          article: "articles",
          youtube: "youtube",
        }[previous.type];
        const wasDeleted = kind === "deleted";
        if (wasDeleted) {
          stats.total = Math.max(0, stats.total - 1);
          stats[resourceCountKey] = Math.max(0, stats[resourceCountKey] - 1);
        }
        stats.inbox = Math.max(
          0,
          stats.inbox +
            (wasDeleted ? 0 : Number(resource.status === "inbox")) -
            Number(previous.status === "inbox"),
        );
        stats.favourites = Math.max(
          0,
          stats.favourites +
            (wasDeleted ? 0 : Number(resource.isFavourite)) -
            Number(previous.isFavourite),
        );
        const recentResources = wasDeleted
          ? current.data.recentResources.filter((item) => item._id !== previous._id)
          : current.data.recentResources.map((item) =>
              item._id === previous._id ? resource : item,
            );

        return {
          ...current,
          data: { ...current.data, stats, recentResources },
        };
      });
    },
    [userId],
  );

  useEffect(() => {
    let active = true;
    requestDashboard().then((result) => {
      if (!active || !result || requestRef.current.id !== result.requestId) {
        return;
      }

      if (result.error) {
        setState({
          ownerId: userId,
          data: null,
          status: "error",
          refreshing: false,
          error: getDashboardErrorMessage(result.error),
        });
        return;
      }

      setState({
        ownerId: userId,
        data: result.data,
        status: "ready",
        refreshing: false,
        error: null,
      });
    });

    return () => {
      active = false;
      requestRef.current.controller?.abort();
      requestRef.current.id += 1;
    };
  }, [requestDashboard, userId]);

  const currentState =
    state.ownerId === userId
      ? state
      : { ownerId: userId, data: null, status: "loading", refreshing: false, error: null };

  return { ...currentState, applyMutation, refresh };
}

export default useDashboardData;
