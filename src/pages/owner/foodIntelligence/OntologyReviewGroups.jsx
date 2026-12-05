import React, { useState } from "react";
import { OWNER_COLORS, PageCard, SectionTitle } from "../OwnerLayout.jsx";
import { fiApi } from "../../../lib/ownerFoodIntelligenceApi.js";
import { Banner, Btn, ConfirmDialog, Loading, Tag, inputStyle, useLoad } from "./fiUi.jsx";
import { ReviseForm, errText } from "./ontologyReviseForm.jsx";

/**
 * 2026-12-04 (plan 81 first wave, Andre: "I should be able to review related proposals together … Allow
 * individual and selective group approval. Nothing should be preselected for approval."). The held proposals in
 * groups, the duplicate-name list and the planned name moves. Everything comes from CK
 * (/food_ontology/review/groups); approving calls the same one-hold approve, once per ticked box, so CK
 * re-checks each proposal. Nothing is ticked until Andre ticks it.
 */

const muted = { fontSize: 12, color: OWNER_COLORS.muted };
const row = { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" };
const line = { borderBottom: `1px solid ${OWNER_COLORS.line}`, padding: "10px 4px" };

const CHECK_TAG = { reject: ["bad", "Plan 84 advises against"], flag: ["warn", "Check first"], ok: ["info", "Passed checks"] };
const FLAG_TEXT = {
  no_evidence: "Not seen in any sampled dish name",
  single_word: "A single word would capture every dish containing it",
  broad_single_word: "A broad single word",
  regression: "Would change dishes that are already typed",
  principle: "Against one of your rules",
  menu_line: "One restaurant's menu line, not general vocabulary",
};
const flagText = (f) => {
  const [code, ...rest] = String(f).split(":");
  return [FLAG_TEXT[code.trim()] || code.trim().replace(/_/g, " "), rest.join(":").trim()].filter(Boolean).join(": ");
};

function Lines({ label, items }) {
  if (!items || !items.length) return null;
  return (
    <div style={{ display: "flex", gap: 10, padding: "4px 0", flexWrap: "wrap" }}>
      <div style={{ ...muted, width: 110, flex: "0 0 110px" }}>{label}</div>
      <div style={{ flex: "1 1 240px", minWidth: 0, fontSize: 13, wordBreak: "break-word" }}>
        {items.map((t, i) => <div key={i}>{t}</div>)}
      </div>
    </div>
  );
}

function checkLines(c) {
  if (!c) return [];
  return [
    c.recommendation ? `Recommendation: ${c.recommendation}` : null,
    ...(c.flags || []).map(flagText),
    `Sample of dishes: ${c.dishes_gained} newly typed at ${c.restaurants} restaurant${c.restaurants === 1 ? "" : "s"}, ${c.dishes_moved} moved, ${c.dishes_lost} lost`,
    c.examples?.length ? `Would type: ${c.examples.join("; ")}` : null,
    c.changes?.length ? `Would change: ${c.changes.join("; ")}` : null,
    c.suspect_captures?.length ? `Looks wrong: ${c.suspect_captures.join("; ")}` : null,
    c.rejected_words?.length ? `Words to leave out: ${c.rejected_words.join(", ")}` : null,
  ].filter(Boolean);
}

function Proposal({ hold, ticked, onTick, canDecide, onChanged, result }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function act(fn, ok) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: "ok", text: ok });
      onChanged();
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
    } finally {
      setBusy(false);
    }
  }
  // Plan 84's rule check and its later reading disagree on a few "standalone key" ones: say so, don't pick.
  const mixed = hold.check?.verdict === "reject" && /^(standalone|keep)/.test(hold.check.recommendation || "");
  const tag = mixed ? ["warn", "Plan 84 advice is mixed"] : hold.check ? CHECK_TAG[hold.check.verdict] : null;
  return (
    <div style={line}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        {canDecide ? <input type="checkbox" checked={ticked} onChange={(e) => onTick(hold.hold_id, e.target.checked)} aria-label={`Select proposal ${hold.hold_id}`} style={{ marginTop: 3 }} /> : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} style={{ background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: OWNER_COLORS.ink, fontWeight: 700, fontSize: 14, wordBreak: "break-word" }}>
            {open ? "▾" : "▸"} {hold.summary}
          </button>
          <div style={{ ...row, marginTop: 4 }}>
            <span style={muted}>#{hold.hold_id}</span>
            {tag ? <Tag tone={tag[0]}>{tag[1]}</Tag> : null}
            {hold.waits_for.length ? <Tag tone="warn">Needs #{hold.waits_for.join(", #")} first</Tag> : null}
            {hold.needed_by.length ? <Tag>{hold.needed_by.length} waiting on this</Tag> : null}
          </div>
          {result ? <div style={{ marginTop: 6 }}><Banner tone={result.ok ? "ok" : "error"}>{result.text}</Banner></div> : null}
          {msg ? <div style={{ marginTop: 6 }}><Banner tone={msg.tone}>{msg.text}</Banner></div> : null}
          {open ? (
            <div style={{ marginTop: 8 }}>
              <Lines label="Current" items={hold.current} />
              <Lines label="Proposed" items={hold.proposed} />
              <Lines label="Reason" items={hold.reason.length ? hold.reason : ["No reason was recorded."]} />
              <Lines label="Evidence" items={hold.evidence} />
              <Lines label="Affects" items={hold.affects} />
              <Lines label="Plan 84 check" items={checkLines(hold.check)} />
              <Lines label="CK notes" items={hold.ck_notes} />
              {canDecide ? (
                <div style={{ ...row, marginTop: 8 }}>
                  <Btn small kind="primary" disabled={busy} onClick={() => act(() => fiApi.ontologyReviewApprove(hold.hold_id), "Approved. CK re-checked it and wrote it.")}>Approve this one</Btn>
                  <Btn small disabled={busy} onClick={() => setMode(mode === "revise" ? null : "revise")}>Revise</Btn>
                  <Btn small kind="danger" disabled={busy} onClick={() => setMode(mode === "reject" ? null : "reject")}>Reject</Btn>
                </div>
              ) : null}
              {mode === "revise" ? <RevisePanel hold={hold} onCancel={() => setMode(null)} onDone={(t) => { setMode(null); setMsg({ tone: "ok", text: t }); onChanged(); }} /> : null}
              {mode === "reject" ? (
                <div style={{ ...row, marginTop: 8 }}>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why (optional)" aria-label="Why reject" style={{ ...inputStyle, flex: "1 1 220px", maxWidth: 420 }} />
                  <Btn small kind="danger" disabled={busy} onClick={() => act(() => fiApi.ontologyReviewReject(hold.hold_id, note), "Rejected. Nothing was written.")}>Reject</Btn>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** The revise form needs the stored fields, which the grouped view leaves out; read them when asked. */
function RevisePanel({ hold, onDone, onCancel }) {
  const data = useLoad(() => fiApi.ontologyReviewHolds({ kind: hold.kind, status: "open" }), [hold.hold_id]);
  if (data.loading) return <Loading />;
  if (data.error) return <Banner tone="error">{errText(data.error)}</Banner>;
  const full = data.data.holds.find((h) => h.hold_id === hold.hold_id);
  return full ? <ReviseForm hold={full} onDone={onDone} onCancel={onCancel} /> : <Banner tone="info">This proposal can't be revised from here. Open it under List by type.</Banner>;
}

/** Selected holds in an order CK can accept: anything another ticked hold needs goes first. */
export function approvalOrder(holds, ticked) {
  const byId = new Map(holds.filter((h) => ticked.has(h.hold_id)).map((h) => [h.hold_id, h]));
  const out = [];
  const seen = new Set();
  const visit = (h) => {
    if (seen.has(h.hold_id)) return;
    seen.add(h.hold_id);
    for (const w of h.waits_for) if (byId.has(w)) visit(byId.get(w));
    out.push(h);
  };
  for (const h of holds) if (byId.has(h.hold_id)) visit(h);
  return out;
}

function Group({ group, canDecide, onBack, onChanged }) {
  // Always starts empty: nothing is preselected for approval.
  const [ticked, setTicked] = useState(() => new Set());
  const [confirm, setConfirm] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState({});
  const [done, setDone] = useState(null);
  const tick = (id, on) => setTicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  const chosen = approvalOrder(group.holds, ticked);
  const against = chosen.filter((h) => h.check?.verdict === "reject").length;
  const toCheck = chosen.filter((h) => h.check?.verdict === "flag").length;
  async function approveChosen() {
    const out = {};
    let ok = 0;
    for (let i = 0; i < chosen.length; i += 1) {
      const h = chosen[i];
      setProgress(`Approving ${i + 1} of ${chosen.length}…`);
      try {
        await fiApi.ontologyReviewApprove(h.hold_id);
        out[h.hold_id] = { ok: true, text: "Approved." };
        ok += 1;
      } catch (e) {
        out[h.hold_id] = { ok: false, text: `Not approved: ${errText(e)}` };
      }
      setResults({ ...out });
    }
    setProgress(null);
    setConfirm(false);
    setTicked(new Set());
    setDone({ ok, failed: chosen.filter((h) => !out[h.hold_id].ok).map((h) => ({ id: h.hold_id, summary: h.summary, text: out[h.hold_id].text })) });
    onChanged();
  }
  return (
    <PageCard style={{ padding: 20 }}>
      <div style={{ marginBottom: 10 }}><Btn small onClick={onBack}>‹ All groups</Btn></div>
      <SectionTitle title={group.title} />
      {group.note ? <p style={{ ...muted, fontSize: 13, margin: "0 0 10px" }}>{group.note}</p> : null}
      {done ? (
        <Banner tone={done.failed.length ? "warn" : "ok"}>
          {done.ok} approved{done.failed.length ? `, ${done.failed.length} not approved:` : "."}
          {done.failed.map((f) => <div key={f.id}>#{f.id} {f.summary}: {f.text}</div>)}
        </Banner>
      ) : null}
      {canDecide ? (
        <div style={{ ...row, position: "sticky", top: 0, background: "#fff", padding: "8px 0", zIndex: 2, borderBottom: `1px solid ${OWNER_COLORS.line}` }}>
          <Btn small onClick={() => setTicked(new Set(group.holds.map((h) => h.hold_id)))}>Select all {group.holds.length}</Btn>
          <Btn small onClick={() => setTicked(new Set())} disabled={!ticked.size}>Clear</Btn>
          <Btn small kind="primary" disabled={!chosen.length || Boolean(progress)} onClick={() => setConfirm(true)}>Approve selected ({chosen.length})</Btn>
        </div>
      ) : null}
      {group.holds.map((h) => <Proposal key={h.hold_id} hold={h} ticked={ticked.has(h.hold_id)} onTick={tick} canDecide={canDecide} onChanged={onChanged} result={results[h.hold_id]} />)}
      {!group.holds.length ? <div style={{ ...muted, fontSize: 13, padding: "14px 0" }}>Nothing left in this group.</div> : null}
      {confirm ? (
        <ConfirmDialog title={`Approve ${chosen.length} proposal${chosen.length === 1 ? "" : "s"}`} word="APPROVE" actionLabel="Approve them" busy={Boolean(progress)} onCancel={() => setConfirm(false)} onConfirm={approveChosen}>
          <p style={{ fontSize: 13 }}>CK re-checks each one and writes it to the live ontology. Any it refuses stays waiting.</p>
          {against ? <Banner tone="error">{against} of these {against === 1 ? "is one" : "are ones"} Plan 84 advises against.</Banner> : null}
          {toCheck ? <Banner tone="warn">{toCheck} {toCheck === 1 ? "carries" : "carry"} a “check first” note.</Banner> : null}
          <ul style={{ fontSize: 13, margin: "0 0 0 18px", padding: 0, maxHeight: 220, overflow: "auto" }}>
            {chosen.map((h) => <li key={h.hold_id}>#{h.hold_id} {h.summary}</li>)}
          </ul>
          {progress ? <p style={{ fontSize: 13 }}>{progress}</p> : null}
        </ConfirmDialog>
      ) : null}
    </PageCard>
  );
}

/** Keep the last answer on screen while reloading, so an approval doesn't wipe the group being read. */
function useReview() {
  const data = useLoad(() => fiApi.ontologyReviewGroups(), []);
  const [last, setLast] = useState(null);
  if (data.data && data.data !== last) setLast(data.data);
  return { ...data, data: data.data || last };
}

export function ReviewGroups() {
  const review = useReview();
  const [openId, setOpenId] = useState(null);
  if (!review.data) return review.error ? <Banner tone="error">{errText(review.error)}</Banner> : <Loading />;
  const { groups, totals, you } = review.data;
  const canDecide = you?.role === "founder";
  const open = openId ? groups.find((g) => g.id === openId) || { id: openId, title: "This group is finished", holds: [] } : null;
  if (open) return <Group key={open.id} group={open} canDecide={canDecide} onBack={() => setOpenId(null)} onChanged={review.reload} />;
  return (
    <PageCard style={{ padding: 20 }}>
      <SectionTitle title={`${totals.open} proposals waiting, in ${groups.length} groups`} />
      {!canDecide ? <Banner tone="info">Only Andre approves, rejects or revises ontology proposals. You can read them.</Banner> : null}
      {review.error ? <Banner tone="error">{errText(review.error)}</Banner> : null}
      {groups.map((g) => (
        <button key={g.id} type="button" onClick={() => setOpenId(g.id)} style={{ ...line, display: "block", width: "100%", background: "none", border: 0, borderBottom: line.borderBottom, textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: OWNER_COLORS.ink }}>
          <span style={{ ...row }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>{g.title}</span>
            <span style={muted}>{g.count}</span>
            {g.advised_against ? <Tag tone="bad">{g.advised_against} advised against</Tag> : null}
            {g.to_check ? <Tag tone="warn">{g.to_check} to check</Tag> : null}
          </span>
        </button>
      ))}
      {!groups.length ? <div style={{ ...muted, fontSize: 13 }}>Nothing is waiting.</div> : null}
    </PageCard>
  );
}

const SPLIT_STATE = { not_filed: ["neutral", "Not sent to CK"], held: ["warn", "Waiting for approval"], exists: ["info", "Already exists"], unavailable: ["bad", "Can't be sent now"] };

export function DuplicateNames() {
  const review = useReview();
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!review.data) return review.error ? <Banner tone="error">{errText(review.error)}</Banner> : <Loading />;
  const { duplicates, you } = review.data;
  const canDecide = you?.role === "founder";
  async function send(name) {
    setBusy(true);
    setMsg(null);
    try {
      const out = await fiApi.ontologyDuplicateFile(name);
      if (out.result.decision === "hold") setMsg({ tone: "ok", text: `"${name}" is now waiting for your approval (#${out.result.hold_id}). Nothing live changed.` });
      else setMsg({ tone: "error", text: `CK did not take "${name}": ${(out.result.reasons || []).map((r) => r.message).join(" ")}` });
      review.reload();
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  return (
    <PageCard style={{ padding: 20 }}>
      <SectionTitle title={`${duplicates.length} duplicate names, decided one at a time`} />
      <p style={{ ...muted, fontSize: 13, margin: "0 0 10px" }}>
        Each of these would be a new food type whose name its parent already carries, so CK refused them on Nov 30. Leaving one alone keeps the parent as it is. Nothing is deleted, merged or moved from this list.
      </p>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      {duplicates.map((d) => (
        <div key={d.name} style={line}>
          <div style={row}>
            <strong style={{ fontSize: 14 }}>{d.name}</strong>
            <Tag tone={SPLIT_STATE[d.state][0]}>{SPLIT_STATE[d.state][1]}{d.hold_id ? ` #${d.hold_id}` : ""}</Tag>
          </div>
          <Lines label="Current" items={d.parent} />
          <Lines label="Proposed" items={d.proposed} />
          <Lines label="Reason" items={[d.why].filter(Boolean)} />
          <Lines label="Watch out" items={[d.conflicts].filter(Boolean)} />
          <Lines label="Plan 84 advice" items={[d.advice || "No recommendation recorded."]} />
          {canDecide && d.state === "not_filed" ? <div style={{ marginTop: 6 }}><Btn small onClick={() => setConfirm(d.name)} disabled={busy}>Send to CK as its own type</Btn></div> : null}
        </div>
      ))}
      {confirm ? (
        <ConfirmDialog title={`Send "${confirm}" to CK`} word="SEND" actionLabel="Send it" busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => send(confirm)}>
          <p style={{ fontSize: 13 }}>CK holds it for you. It is not approved, and the parent keeps everything it has.</p>
        </ConfirmDialog>
      ) : null}
    </PageCard>
  );
}

const MOVE_STATE = {
  wrong_link: ["bad", "Wrong link is active", "The old type still carries this name. Remove it there; approving the new type alone leaves the wrong link."],
  travels: ["info", "Valid name, travels with the new type", "The old type does not carry it. Approving the new type's proposal keeps the name in the right place."],
  waiting_for_parent: ["neutral", "Valid name, not sent yet", "The new type can be sent only after its parent is approved. The old type does not carry the name."],
  needs_split_decision: ["warn", "Waits on a duplicate-name decision", "Its new type is one of the duplicate names."],
  done: ["info", "Moved", "The name is on its new type."],
};

export function AliasMoves() {
  const review = useReview();
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!review.data) return review.error ? <Banner tone="error">{errText(review.error)}</Banner> : <Loading />;
  const { alias_moves: moves, you } = review.data;
  const canDecide = you?.role === "founder";
  const counts = {};
  for (const m of moves) counts[m.state] = (counts[m.state] || 0) + 1;
  async function remove(m) {
    setBusy(true);
    setMsg(null);
    try {
      const out = await fiApi.ontologyPropose({ kind: "ontology_alias", action: "retire", fields: { product_key: m.from_key, alias_text: m.text }, note: `"${m.text}" belongs on ${m.to_name}, not ${m.from_name}` });
      if (out.result.decision === "hold") setMsg({ tone: "ok", text: `Removal of "${m.text}" is waiting for your approval (#${out.result.hold_id}).` });
      else setMsg({ tone: "error", text: (out.result.reasons || []).map((r) => r.message).join(" ") });
      review.reload();
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  return (
    <PageCard style={{ padding: 20 }}>
      <SectionTitle title={`${moves.length} planned name moves`} />
      <p style={{ fontSize: 13, margin: "0 0 10px" }}>
        Wrong links active now: <strong>{counts.wrong_link || 0}</strong>. {Object.entries(counts).filter(([s]) => s !== "wrong_link").map(([s, n]) => `${n} ${MOVE_STATE[s][1].toLowerCase()}`).join(" · ")}
      </p>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      {moves.map((m) => (
        <div key={`${m.from_key}:${m.text}`} style={line}>
          <div style={row}>
            <strong style={{ fontSize: 14 }}>“{m.text}”</strong>
            <span style={{ fontSize: 13 }}>{m.from_name} → {m.to_name}</span>
            <Tag tone={MOVE_STATE[m.state][0]}>{MOVE_STATE[m.state][1]}{m.destination_hold ? ` #${m.destination_hold}` : ""}</Tag>
          </div>
          <div style={{ ...muted, marginTop: 4 }}>
            {MOVE_STATE[m.state][2]}{m.why ? ` ${m.why}` : ""}{m.name_in_source_title ? ` “${m.text}” is also part of the old type's title; renaming it is a separate proposal.` : ""}
            {m.held_on_source ? ` Held proposal #${m.held_on_source} would put it on the old type: revise or reject that one.` : ""}
          </div>
          {canDecide && m.active_on_source ? <div style={{ marginTop: 6 }}><Btn small onClick={() => setConfirm(m)} disabled={busy}>Propose removing it from {m.from_name}</Btn></div> : null}
        </div>
      ))}
      {confirm ? (
        <ConfirmDialog title={`Remove "${confirm.text}" from ${confirm.from_name}`} word="SEND" actionLabel="Send to CK" busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => remove(confirm)}>
          <p style={{ fontSize: 13 }}>CK holds the removal for you. The name stays active until you approve it.</p>
        </ConfirmDialog>
      ) : null}
    </PageCard>
  );
}
