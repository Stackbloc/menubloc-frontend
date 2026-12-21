/**
 * People You May Know (plan 88 Phase 1, Andre 2026-12-21): the suggestions for one place, with Connect,
 * × (don't suggest again) and Undo. Drawn by components/social/PeopleYouMayKnow.jsx.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { dismissPersonYouMayKnow, getPeopleYouMayKnow, requestConnection, restorePersonYouMayKnow } from "../lib/consumerApi.js";

const usable = (d) => (d?.people || []).filter((p) => p?.user_id && p.name && p.reason);

export function usePeopleYouMayKnow(surface, limit, enabled = true) {
  const [people, setPeople] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [asked, setAsked] = useState(() => new Set());
  const [undo, setUndo] = useState(null);
  const [error, setError] = useState("");
  const loadingMore = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    (async () => {
      try {
        const d = await getPeopleYouMayKnow({ surface, limit });
        if (!alive) return;
        setPeople(usable(d));
        setHasMore(d?.has_more === true);
      } catch (e) {
        if (alive) setError(e?.message || "Couldn’t load suggestions.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled, limit, surface]);

  useEffect(() => {
    if (!undo) return undefined;
    const t = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(t);
  }, [undo]);

  const loadMore = useCallback(async () => {
    if (!people || loadingMore.current) return;
    loadingMore.current = true;
    try {
      // People asked since the list loaded are no longer suggestions, so the server doesn't count them.
      const d = await getPeopleYouMayKnow({ surface, limit, offset: people.filter((p) => !asked.has(p.user_id)).length });
      setPeople((cur) => [...cur, ...usable(d).filter((p) => !cur.some((c) => c.user_id === p.user_id))]);
      setHasMore(d?.has_more === true);
      setError("");
    } catch (e) {
      setError(e?.message || "Couldn’t load suggestions.");
    } finally {
      loadingMore.current = false;
    }
  }, [asked, limit, people, surface]);

  const connect = async (p) => {
    setAsked((s) => new Set(s).add(p.user_id));
    try {
      await requestConnection({ recipient_user_id: p.user_id, source: "people_you_may_know" });
      setError("");
    } catch (e) {
      setAsked((s) => {
        const next = new Set(s);
        next.delete(p.user_id);
        return next;
      });
      setError(e?.message || "Couldn’t send that.");
    }
  };

  const putBack = (person, at) =>
    setPeople((cur) => (cur.some((p) => p.user_id === person.user_id) ? cur : [...cur.slice(0, at), person, ...cur.slice(at)]));

  const dismiss = async (person) => {
    const at = Math.max(0, people.findIndex((p) => p.user_id === person.user_id));
    setPeople((cur) => cur.filter((p) => p.user_id !== person.user_id));
    setUndo({ person, at });
    try {
      await dismissPersonYouMayKnow(person.user_id);
    } catch (e) {
      putBack(person, at);
      setUndo(null);
      setError(e?.message || "Couldn’t hide that. Try again.");
    }
  };

  const undoDismiss = async () => {
    const { person, at } = undo;
    setUndo(null);
    try {
      await restorePersonYouMayKnow(person.user_id);
      putBack(person, at);
    } catch (e) {
      setError(e?.message || "Couldn’t undo that. Try again.");
    }
  };

  return { people, hasMore, asked, undo: undo?.person || null, error, loadMore, connect, dismiss, undoDismiss };
}
