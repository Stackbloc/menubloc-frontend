// 2026-12-31 (Andre, KFC price review): "i cannot see the menu source ... even when i go back to sources".
// The files already on a Menubot job, each openable. Only a file the last read saved a copy of can be shown;
// the others are named and say so.
import React, { useEffect, useRef, useState } from "react";
import { fetchKnowledgeBotSource } from "../../lib/ownerApi.js";
import MenuSourcePanel from "./MenuSourcePanel.jsx";
import { OWNER_COLORS } from "./OwnerLayout.jsx";

const note = { fontSize: 12, color: OWNER_COLORS.muted, marginTop: 8 };

export default function MenubotSavedSources({ jobId, evidence, savedHashes }) {
  const [open, setOpen] = useState(null); // { sha256, type, href, text }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const hrefRef = useRef(null);
  useEffect(() => () => hrefRef.current && URL.revokeObjectURL(hrefRef.current), []);

  const files = (evidence || []).filter((e) => e.file_name);
  if (!files.length) return null;

  const saved = new Set(savedHashes || []);
  const shaOf = (e) => e.parsed_summary?.archive?.original?.sha256;
  const sources = files
    .filter((e) => saved.has(shaOf(e)))
    .map((e) => ({ sha256: shaOf(e), file_name: e.file_name, mime_type: e.mime_type, url: null }));
  const missing = files.filter((e) => !saved.has(shaOf(e)));

  async function pick(source) {
    setBusy(true);
    setMessage("");
    try {
      const blob = await fetchKnowledgeBotSource(jobId, source.sha256);
      if (hrefRef.current) URL.revokeObjectURL(hrefRef.current);
      const type = blob.type || source.mime_type || "";
      const text = type.startsWith("text/") ? await blob.text() : null;
      hrefRef.current = URL.createObjectURL(blob);
      setOpen({ sha256: source.sha256, type, href: hrefRef.current, text });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ margin: "8px 0 14px" }} data-testid="menubot-saved-sources">
      {sources.length ? (
        <div style={{ height: open ? 520 : "auto" }}>
          <MenuSourcePanel sources={sources} label={(s) => s.file_name} open={open} busy={busy} message={message} onPick={pick} />
        </div>
      ) : null}
      {missing.length ? (
        <div style={note}>
          No saved copy to show for {missing.length} file{missing.length === 1 ? "" : "s"}: {missing.map((e) => e.file_name).join(", ")}. Add{" "}
          {missing.length === 1 ? "it" : "them"} again to see {missing.length === 1 ? "it" : "them"} here.
        </div>
      ) : null}
    </div>
  );
}
