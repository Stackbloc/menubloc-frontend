// R-025: verify an extraction against its original sources before it can be published.
// Saving a list never verifies it; verification is the button here and the server enforces it.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { OWNER_COLORS } from "./OwnerLayout.jsx";
import {
  fetchKnowledgeBotSource,
  getKnowledgeBotVerification,
  rejectKnowledgeBotJob,
  reprocessKnowledgeBotSource,
  verifyKnowledgeBotJob,
} from "../../lib/ownerApi.js";
import MenuSourcePanel from "./MenuSourcePanel.jsx";

const box = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "12px 16px" };
const button = {
  border: `1px solid ${OWNER_COLORS.line}`,
  borderRadius: 8,
  background: "transparent",
  color: OWNER_COLORS.ink,
  padding: "6px 12px",
  fontSize: 13,
  cursor: "pointer",
};
const sourceLink = { ...button, color: OWNER_COLORS.accent, textDecoration: "underline", overflowWrap: "anywhere" };
const small = { fontSize: 12, color: OWNER_COLORS.muted };
const money = (v) => (v == null || v === "" ? "no price" : `$${Number(v).toFixed(2)}`);
const sourceLabel = (s, i) => s.file_name || s.url || `Source ${i + 1}`;

export default function MenubotVerification({ jobId, revision, canEdit, onStatus, onEdit, onAddSources, onReadAgain, onRejected, sourceOnly = false, shortcutSlot = null, onReady, onFailed, compact = false, panelSlot = null }) {
  const [pack, setPack] = useState(null);
  const [message, setMessage] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [open, setOpen] = useState(null); // { sha256, type, href, text }
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [checked, setChecked] = useState({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [reread, setReread] = useState(false);
  const hrefRef = useRef(null);
  const previewRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const next = await getKnowledgeBotVerification(jobId);
      setPack(next);
      setMessage("");
      onStatus?.({ required: true, verified: Boolean(next.verified) });
    } catch (err) {
      setPack(null);
      // An older server has no verification step; leave publishing as it was.
      if (err.status === 404 && !err.payload?.code) {
        setUnavailable(true);
        onStatus?.({ required: false, verified: false });
        return;
      }
      setMessage(err.message);
      onStatus?.({ required: true, verified: false });
    }
  }, [jobId, onStatus]);

  useEffect(() => {
    setChecked({});
    setOpen(null);
    load();
  }, [load, revision]);

  useEffect(() => () => hrefRef.current && URL.revokeObjectURL(hrefRef.current), []);

  async function act(work) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  const openSource = (source) =>
    act(async () => {
      const blob = await fetchKnowledgeBotSource(jobId, source.sha256);
      if (hrefRef.current) URL.revokeObjectURL(hrefRef.current);
      const type = blob.type || source.mime_type || "";
      const text = type.startsWith("text/") ? await blob.text() : null;
      hrefRef.current = URL.createObjectURL(blob);
      setOpen({ sha256: source.sha256, type, href: hrefRef.current, text });
      setPack((p) => ({ ...p, sources: p.sources.map((s) => (s.sha256 === source.sha256 ? { ...s, viewed: true } : s)) }));
    });

  // 2026-12-28 (Andre): "simplify this so it is clear how to send". Beside Send there is no verify button: once every
  // source is opened and every uncertain line ticked, Send itself records the check (onReady hands it the call).
  const readyToSend = Boolean(
    shortcutSlot && pack && !pack.verified && pack.quality.verdict !== "FAIL" && pack.sources.length > 0 &&
      pack.sources.every((s) => s.viewed) && (compact || pack.unresolved.every((d) => checked[d.id]))
  );
  useEffect(() => {
    if (!readyToSend) return undefined;
    onReady?.({
      confirm: async () => {
        await verifyKnowledgeBotJob(jobId, { fingerprint: pack.fingerprint, acknowledged: compact ? pack.unresolved.map((d) => d.id) : Object.keys(checked).filter((k) => checked[k]) });
        await load();
      },
    });
    return () => onReady?.(null);
  }, [readyToSend, pack, checked, compact, jobId, load, onReady]);

  // 2026-12-28 (Andre, Korean Bbq House): "still not clear how to move this menu to CK". A failed read cannot be sent,
  // so the page says that and what to do, instead of a greyed-out button under a list of tick boxes.
  const failedRead = pack?.quality?.verdict === "FAIL";
  useEffect(() => {
    onFailed?.(failedRead ? pack.quality.reasons?.join(" · ") || "The read was too poor" : null);
    return () => onFailed?.(null);
  }, [failedRead, pack, onFailed]);

  // The panel is on screen, so showing the first source there counts as opening it. Other sources need their tab
  // pressed. A hidden browser tab waits until it is looked at.
  const autoShown = useRef(null);
  const first = pack?.sources?.[0];
  useEffect(() => {
    if (!panelSlot || !first || open) return undefined;
    const show = () => {
      if (document.visibilityState === "hidden" || autoShown.current === panelSlot) return;
      autoShown.current = panelSlot;
      openSource(first);
    };
    show();
    document.addEventListener("visibilitychange", show);
    return () => document.removeEventListener("visibilitychange", show);
    // openSource is rebuilt on every render; the slot and the first source decide when to look.
  }, [panelSlot, first?.sha256, open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (unavailable) return null;
  if (!pack) return message ? <div style={{ ...box, fontSize: 13 }}>{message}</div> : <div style={small}>Loading verification…</div>;

  const unseen = pack.sources.filter((s) => !s.viewed).length;
  const unchecked = pack.unresolved.filter((d) => !checked[d.id]).length;
  const failed = pack.quality.verdict === "FAIL";
  const lines = onlyOpen && open ? pack.lines.filter((l) => l.source_ref?.sha256 === open.sha256) : pack.lines;
  const canVerify = !failed && !busy && pack.sources.length > 0 && unseen === 0 && unchecked === 0;

  const verify = () =>
    act(async () => {
      await verifyKnowledgeBotJob(jobId, { fingerprint: pack.fingerprint, acknowledged: Object.keys(checked).filter((k) => checked[k]) });
      await load();
    });
  const verifyStyle = { ...button, background: canVerify ? OWNER_COLORS.accent : "transparent", color: canVerify ? "#fff" : OWNER_COLORS.muted };
  // Everything still needed to send, as one numbered list beside Send: the panel above is far up a long menu.
  const uncertain = pack.unresolved.length;
  const steps = [
    {
      done: unseen === 0,
      title: pack.sources.length > 1 ? `Open all ${pack.sources.length} sources` : "Open the source",
      body: (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {pack.sources.map((s, i) => (
            <button
              key={s.sha256}
              type="button"
              style={button}
              disabled={busy}
              onClick={async () => {
                // A web page opens in its own tab, so you stay here by Send. Opened before the await, or it is blocked.
                const live = /^https?:\/\//i.test(s.url || "");
                if (live) window.open(s.url, "_blank", "noopener,noreferrer");
                await openSource(s);
                if (!live) previewRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
              }}
            >
              {s.viewed ? "✓ " : "Open "}
              {sourceLabel(s, i)}
            </button>
          ))}
        </div>
      ),
    },
    uncertain && {
      done: unchecked === 0,
      title: uncertain === 1 ? "Tick this line to show you checked it" : `Tick these ${uncertain} lines to show you checked them`,
      body: pack.unresolved.map((d) => (
        <label key={d.id} style={{ display: "block", fontSize: 13 }}>
          <input type="checkbox" checked={Boolean(checked[d.id])} onChange={(e) => setChecked((c) => ({ ...c, [d.id]: e.target.checked }))} />{" "}
          {d.name || "(no name)"} · {money(d.price)} <span style={small}>{d.reason}</span>
        </label>
      )),
    },
    {
      done: false,
      title: "Press Send",
      body: <div style={small}>Pressing Send confirms you checked this menu against {pack.sources.length > 1 ? "its sources" : "its source"}.</div>,
    },
  ].filter((step) => step && !(compact && step.title === "Press Send"));
  // 2026-12-28 (Andre, Oomasa): "checking boxes for NO REASON?!" On the Restaurant menu screen there are none: the
  // lines being left out are listed, and pressing Send is the OK for them.
  if (compact && uncertain) {
    const at = steps.findIndex((s) => s.title.startsWith("Tick"));
    steps[at] = {
      done: false,
      title: uncertain === 1 ? "1 line will be left out" : `${uncertain} lines will be left out`,
      body: (
        <div style={{ fontSize: 13 }}>
          <div style={small}>To keep one, fix its price or name under Modify items before you send.</div>
          <details>
            <summary>See {uncertain === 1 ? "the line" : "the lines"}</summary>
            {pack.unresolved.map((d) => (
              <div key={d.id}>{d.name || "(no name)"} · {money(d.price)}</div>
            ))}
          </details>
        </div>
      ),
    };
  }
  const notes = compact ? steps.slice(1) : steps;
  const shortcut =
    shortcutSlot && !pack.verified && !failed
      ? createPortal(
          compact ? (
            <div style={{ display: "grid", gap: 8 }} data-testid="menubot-verify-shortcut">
              {unseen ? <strong style={{ fontSize: 14 }}>{panelSlot ? "Open each source on the right, then publish." : "Open the menu source above, then publish."}</strong> : null}
              {notes.map((step) => (
                <div key={step.title} style={{ display: "grid", gap: 4 }}>
                  <strong style={{ fontSize: 13 }}>{step.title}</strong>
                  {step.body}
                </div>
              ))}
              {message ? <div style={small}>{message}</div> : null}
            </div>
          ) : (
          <div style={{ ...box, display: "grid", gap: 10, marginTop: 16 }} data-testid="menubot-verify-shortcut">
            <strong style={{ fontSize: 14 }}>To send this menu</strong>
            {steps.map((step, i) => (
              <div key={step.title} style={{ display: "grid", gap: 6 }}>
                <strong style={{ fontSize: 13 }}>
                  {step.done ? "✓" : `${i + 1}.`} {step.title}
                </strong>
                {step.body}
              </div>
            ))}
            {message ? <div style={small}>{message}</div> : null}
          </div>
          ),
          shortcutSlot
        )
      : null;

  const preview = (
        <div ref={previewRef} style={{ ...box, minHeight: compact ? 0 : 200, maxHeight: 520, overflow: "auto" }}>
          {!open ? <div style={small}>Click a source button above to see the original here.</div> : null}
          {open && pack.sources.find((x) => x.sha256 === open.sha256)?.url ? (
            <a href={pack.sources.find((x) => x.sha256 === open.sha256).url} target="_blank" rel="noreferrer" style={{ display: "block", fontSize: 13, marginBottom: 8 }}>
              Open the live page in a new tab
            </a>
          ) : null}
          {open && open.type.startsWith("image/") ? <img src={open.href} alt="Original menu source" style={{ maxWidth: "100%" }} /> : null}
          {/* The site's security policy does not allow framed files, so a PDF opens in its own tab. */}
          {open && open.type === "application/pdf" ? (
            <a href={open.href} target="_blank" rel="noreferrer">
              Open the PDF in a new tab
            </a>
          ) : null}
          {open && open.text != null ? <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, margin: 0 }}>{open.text}</pre> : null}
          {open && open.text == null && !open.type.startsWith("image/") && open.type !== "application/pdf" ? (
            <a href={open.href} download>
              Download the source
            </a>
          ) : null}
        </div>
  );
  if (compact) {
    return (
      <div style={{ ...box, display: "grid", gap: 10, background: "#fff" }} data-testid="menubot-verification">
        {shortcut}
        {panelSlot ? (
          createPortal(<MenuSourcePanel sources={pack.sources} label={sourceLabel} open={open} busy={busy} message={message} onPick={openSource} />, panelSlot)
        ) : (
          <>
            <strong>Menu source</strong>
            {steps[0].body}
          </>
        )}
        <div>
          <button type="button" style={button} disabled={busy} onClick={onAddSources}>
            Paste or add a source
          </button>
        </div>
        {open && !panelSlot ? preview : null}
        {message ? <div style={{ fontSize: 13 }}>{message}</div> : null}
      </div>
    );
  }

  return (
    <div style={{ ...box, display: "grid", gap: 12 }} data-testid="menubot-verification">
      {shortcut}
      <div>
        <strong>
          {sourceOnly
            ? "Original source: open it and correct the lines below against it"
            : pack.verified ? "Verified" : failed ? "Failed quality check: cannot be published" : "Check this menu against its sources"}
        </strong>
        {!sourceOnly && pack.quality.reasons?.length ? <div style={small}>{pack.quality.reasons.join(" · ")}</div> : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {pack.sources.map((s, i) => (
          <span key={s.sha256} style={{ display: "inline-flex", gap: 4 }}>
            {/* 2026-12-30 (Andre): "the source should be a link to the actual source (clickable)". The click also
                shows our saved copy below, which is what records the source as opened. */}
            {/^https?:\/\//i.test(s.url || "") ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" style={sourceLink} onClick={() => openSource(s)}>
                {s.viewed ? "✓ " : ""}
                {sourceLabel(s, i)}
              </a>
            ) : (
              <button type="button" style={button} disabled={busy} onClick={() => openSource(s)}>
                {s.viewed ? "✓ " : ""}
                {sourceLabel(s, i)}
              </button>
            )}
            {s.evidence_id && !s.url && s.mime_type !== "text/plain" ? (
              <button
                type="button"
                style={button}
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const out = await reprocessKnowledgeBotSource(jobId, s.evidence_id);
                    setReread(true);
                    setMessage(`Read ${out.items_found} item(s) from ${sourceLabel(s, i)}. Read the menu again to use them.`);
                  })
                }
              >
                Read again
              </button>
            ) : null}
          </span>
        ))}
      </div>

      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        {preview}
        {sourceOnly ? null : (
        <div style={{ ...box, maxHeight: 520, overflow: "auto", fontSize: 13 }}>
          <label style={{ ...small, display: "block", marginBottom: 6 }}>
            <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} /> Only lines from the open source
          </label>
          {lines.map((l, i) => (
            <div key={`${l.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "3px 0" }}>
              <span>
                {l.name}
                {l.section ? <span style={small}> · {l.section}</span> : null}
              </span>
              <span>{money(l.price)}</span>
            </div>
          ))}
          {!lines.length ? <div style={small}>No lines.</div> : null}
        </div>
        )}
      </div>

      {sourceOnly ? null : (
      <>

      {pack.unresolved.length && !failed ? (
        <div>
          <strong style={{ fontSize: 13 }}>Missing or uncertain ({pack.unresolved.length}) — these are not published</strong>
          {pack.unresolved.map((d) => (
            <label key={d.id} style={{ display: "block", fontSize: 13 }}>
              <input type="checkbox" checked={Boolean(checked[d.id])} onChange={(e) => setChecked((c) => ({ ...c, [d.id]: e.target.checked }))} />{" "}
              {d.name || "(no name)"} · {money(d.price)} <span style={small}>{d.reason}</span>
            </label>
          ))}
        </div>
      ) : null}

      {pack.rejected.length || pack.set_aside.length ? (
        <details style={{ fontSize: 13 }}>
          <summary>
            Rejected ({pack.rejected.length}) and set aside ({pack.set_aside.length})
          </summary>
          {pack.rejected.map((r, i) => (
            <div key={`r${i}`}>
              {r.name} · {money(r.price)} <span style={small}>{r.reasons.join(", ")}</span>
            </div>
          ))}
          {pack.set_aside.map((r, i) => (
            <div key={`s${i}`}>
              {r.name} · {money(r.price)} <span style={small}>{r.kind === "deal" ? "goes to Deals" : r.reason}</span>
            </div>
          ))}
        </details>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        {shortcutSlot && (failed || !pack.verified) ? null : (
          <button type="button" style={verifyStyle} disabled={!canVerify || pack.verified} onClick={verify}>
            {pack.verified ? "Verified" : "I checked it against the sources — verify"}
          </button>
        )}
        {canEdit && !pack.locked ? (
          <button type="button" style={button} disabled={busy} onClick={onEdit}>
            Correct lines
          </button>
        ) : null}
        <button type="button" style={button} disabled={busy} onClick={onAddSources}>
          Add sources
        </button>
        {reread ? (
          <button
            type="button"
            style={button}
            disabled={busy}
            onClick={() => {
              if (window.confirm("Reading the menu again replaces your corrections. Continue?")) {
                setReread(false);
                onReadAgain();
              }
            }}
          >
            Read menu again
          </button>
        ) : null}
      </div>
      {!shortcutSlot && !pack.verified && !failed ? (
        <div style={small}>
          {unseen ? `${unseen} source(s) not opened. ` : ""}
          {unchecked ? `${unchecked} uncertain line(s) not ticked. ` : ""}
          Saving corrections does not verify.
        </div>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <input
          aria-label="Reason for rejecting"
          placeholder="Reason for rejecting this menu"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          style={{ ...button, cursor: "text", flex: "1 1 220px" }}
        />
        <button
          type="button"
          style={button}
          disabled={busy || !reason.trim()}
          onClick={() => {
            if (!window.confirm("Reject this whole menu? This job can never be published.")) return;
            act(async () => {
              await rejectKnowledgeBotJob(jobId, reason.trim());
              onRejected();
            });
          }}
        >
          Reject whole menu
        </button>
      </div>
      {message ? <div style={{ fontSize: 13 }}>{message}</div> : null}
      </>
      )}
    </div>
  );
}
