import { useEffect, useState } from "react";
import { getOwnerMenuUploads } from "../../lib/ownerApi.js";

const MAX_PAGES = 10;

/** Uploads with individual menu lines held back (the former "Needs review" list), every page of it. */
export function useHeldLineUploads() {
  const [state, setState] = useState({ uploads: null, failed: false, more: false });
  useEffect(() => {
    let live = true;
    (async () => {
      const uploads = [];
      let total = 0;
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const data = await getOwnerMenuUploads({ status: "needs_review", page });
        const rows = data?.uploads || [];
        uploads.push(...rows);
        total = Number(data?.total) || uploads.length;
        if (!rows.length || uploads.length >= total) break;
      }
      if (live) setState({ uploads: uploads.filter((u) => u.human_review_items > 0), failed: false, more: uploads.length < total });
    })().catch(() => live && setState({ uploads: [], failed: true, more: false }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
