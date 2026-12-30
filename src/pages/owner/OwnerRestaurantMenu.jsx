// 2026-12-28 (Andre): "All I need to know: does the restaurant have a menu on menuply? If yes, can I view it.
// If no, can I capture it from online. Is a menu pending? Review it, modify, send to CK." One restaurant, one screen.
// It only uses Menubot's existing server steps; anything unusual (chain, price update) opens in Menubot.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import OwnerLayout, { OWNER_COLORS } from "./OwnerLayout.jsx";
import OwnerMenuList from "./OwnerMenuList.jsx";
import MenubotVerification from "./MenubotVerification.jsx";
import MenuAddChoices from "./MenuAddChoices.jsx";
import MenuSendResult from "./MenuSendResult.jsx";
import { SourceColumn } from "./MenuSourcePanel.jsx";
import useWideScreen from "./useWideScreen.js";
import { MenuEditor } from "./OwnerKnowledgeBot.jsx";
import OwnerFilePicker from "../../components/files/OwnerFilePicker.jsx";
import { asRestaurant, setActiveRestaurant } from "../../lib/ownerRestaurantContext.js";
import { useOwner } from "../../context/OwnerContext.jsx";
import {
  applyKnowledgeBotJob,
  createKnowledgeBotJob,
  findKnowledgeBotMenu,
  getKnowledgeBotJob,
  getMenuConsoleRestaurant,
  getMenuConsoleRestaurantMenus,
  getMenuWorkList,
  getPublicMenuShown,
  listKnowledgeBotJobs,
  saveKnowledgeBotMenuItems,
  updateKnowledgeBotJob,
  uploadKnowledgeBotEvidence,
} from "../../lib/ownerApi.js";

const MAX_FILE_MB = 25;
const card = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "16px 18px", background: "#fff", display: "grid", gap: 10 };
const muted = { fontSize: 13, color: OWNER_COLORS.muted };
const button = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 8, background: "#fff", color: OWNER_COLORS.ink, padding: "9px 14px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" };
const primary = (off) => ({ ...button, background: off ? "#e5e7eb" : OWNER_COLORS.accent, color: off ? OWNER_COLORS.muted : "#fff", border: "none", cursor: off ? "not-allowed" : "pointer" });
const row = { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" };

const reason = (err) => err?.payload?.error || err?.message || "Something went wrong.";
const itemsOf = (job) => job?.research_report?.menu_candidates || [];
const isLive = (m) => m.status === "published" && m.item_count > 0 && m.is_public !== false && m.is_active !== false;

/** Jobs this screen does not handle: they keep their full Menubot page. */
const needsMenubot = (job) =>
  Boolean(job?.preview_plan?.price_update || job?.research_report?.chain_store || job?.chain_id || (job?.target_type && job.target_type !== "restaurant"));

export default function OwnerRestaurantMenu() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { owner } = useOwner();
  // Only the address names the restaurant: without one, this page is the list.
  const rid = Number(searchParams.get("restaurant")) || null;

  const choose = (picked) => {
    const id = Number(picked?.restaurant_id || picked?.id);
    if (!id) return;
    setActiveRestaurant({ id }, owner?.id);
    setSearchParams({ restaurant: String(id) });
  };

  return (
    <OwnerLayout title={rid ? "Restaurant menu" : "Menu list"}>
      {rid ? (
        <>
          <div style={{ marginBottom: 10 }}><Link to="/owner/restaurant-menu" style={muted}>← All menus</Link></div>
          <Screen key={rid} rid={rid} />
        </>
      ) : (
        <OwnerMenuList onSelect={choose} />
      )}
    </OwnerLayout>
  );
}

function Screen({ rid }) {
  const [restaurant, setRestaurant] = useState(null);
  const [menus, setMenus] = useState(null);
  const [shown, setShown] = useState(null); // what diners see; null when it couldn't be read
  const [jobs, setJobs] = useState([]);
  const [entry, setEntry] = useState(null); // this restaurant's row on the menu list
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [files, setFiles] = useState([]);
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [outcome, setOutcome] = useState(null); // what happened to the menu just sent
  const wide = useWideScreen();
  const [panelSlot, setPanelSlot] = useState(null);

  const load = useCallback(async () => {
    const [profile, menuList, jobList, workList] = await Promise.all([
      getMenuConsoleRestaurant(rid),
      getMenuConsoleRestaurantMenus(rid),
      listKnowledgeBotJobs({ restaurant_id: rid, limit: 100 }),
      getMenuWorkList(rid),
    ]);
    setShown((menuList?.menus || []).some(isLive) ? await getPublicMenuShown(rid).catch(() => null) : null);
    setEntry(workList?.restaurants?.[0] || null);
    setRestaurant(profile?.restaurant || null);
    setMenus(menuList?.menus || []);
    setJobs(jobList?.jobs || []);
  }, [rid]);

  useEffect(() => {
    load().catch((err) => setError(reason(err)));
  }, [load]);

  // While a send is under way or CK still has it, look again by itself.
  const waiting = entry?.next === "sending" || (entry?.next === "with_ck" && entry?.ck?.status !== "held" && !entry?.ck?.needs_check);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => load().catch(() => {}), 20000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  const run = async (label, work) => {
    setBusy(label);
    setError("");
    try {
      await work();
    } catch (err) {
      setError(reason(err));
    } finally {
      await load().catch(() => {});
      setBusy("");
    }
  };

  if (!restaurant || !menus) return <div style={muted}>{error || "Loading…"}</div>;

  const name = restaurant.restaurant_name || restaurant.name || `Restaurant ${rid}`;
  const live = menus.filter(isLive);
  // Published is not the same as shown: the live count is the public page's own.
  const notShown = shown ? live.reduce((n, m) => n + m.item_count, 0) - shown.count : 0;
  const notShownMenus = shown ? live.filter((m) => !shown.menuIds.includes(Number(m.id))).map((m) => `${m.display_name || m.name} ${m.item_count}`) : [];
  // The server picks the one current draft; this screen never chooses its own.
  const draft = jobs.find((j) => String(j.id) === entry?.job_id) || null;
  const job = ["ready", "needs_source", "send_failed", "sending"].includes(entry?.next) ? draft : null;
  const sent = entry?.next === "with_ck";
  const emptyRead = entry?.next === "no_menu" && Boolean(draft?.research_report?.quality);
  const ck = entry?.ck || null;
  const rejected = ck?.status === "rejected" && !job && !sent;

  const ensureJob = async () => {
    if (job && !needsMenubot(job)) return job.id;
    const created = await createKnowledgeBotJob({
      target_type: "restaurant",
      target_name: String(name).trim(),
      target_location: [restaurant.city, restaurant.state].filter(Boolean).join(", "),
      restaurant_id: rid,
      chain_id: null,
      admin_notes: "",
      reference_urls: [],
      additional_urls: [],
      scope: { cluster_slug: null, update_mode: "menu", price_scope: "store" },
    });
    return created.job.id;
  };

  const findOnline = () => run("Searching online. This can take a minute…", async () => {
    await findKnowledgeBotMenu(await ensureJob());
    setAdding(false);
  });

  // Photos, PDFs or pasted text. One file per request; a file leaves the list only once it is saved.
  const readMine = () => run("Reading your menu. Each photo takes about half a minute…", async () => {
    const tooBig = files.filter((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    if (tooBig.length) throw new Error(`Over ${MAX_FILE_MB} MB: ${tooBig.map((f) => f.name).join(", ")}.`);
    const id = await ensureJob();
    for (const file of files) {
      const fd = new FormData();
      fd.append("files", file);
      try {
        await uploadKnowledgeBotEvidence(id, fd);
      } catch (err) {
        throw new Error(`${file.name} didn't upload (${reason(err)}). Press Read this menu again to send the rest.`);
      }
      setFiles((prev) => prev.filter((f) => f !== file));
    }
    if (text.trim()) {
      const fd = new FormData();
      fd.append("menu_text", text);
      await uploadKnowledgeBotEvidence(id, fd);
      setText("");
    }
    await findKnowledgeBotMenu(id);
    setAdding(false);
  });

  const getMenu = (
    <div style={card}>
      <strong>Get the menu</strong>
      <div style={row}>
        <button type="button" style={primary(Boolean(busy))} disabled={Boolean(busy)} onClick={findOnline}>Capture it from online</button>
      </div>
      <div style={muted}>Or add it yourself: photos, a PDF, or paste the menu text.</div>
      <OwnerFilePicker files={files} onChange={setFiles} accept="image/*,.pdf,.txt,.md" disabled={Boolean(busy)} label="Menu files" />
      <textarea aria-label="Menu text" placeholder="Paste menu text here" value={text} onChange={(e) => setText(e.target.value)} rows={5}
        style={{ ...button, fontWeight: 400, cursor: "text", width: "100%", boxSizing: "border-box" }} />
      <div style={row}>
        <button type="button" style={button} disabled={Boolean(busy) || (!files.length && !text.trim())} onClick={readMine}>Read this menu</button>
      </div>
    </div>
  );

  const beside = wide && Boolean(job) && !adding && !needsMenubot(job) && itemsOf(job).length > 0;

  return (
    <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
    <div style={{ display: "grid", gap: 14, maxWidth: 820, minWidth: 0, flex: beside ? "1.2 1 0" : "0 1 820px" }}>
      <div style={card}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{name}</h2>
        <div style={muted}>{[restaurant.address_line1, restaurant.city, restaurant.state].filter(Boolean).join(", ")} · #{rid}</div>
        <div style={{ fontSize: 16, fontWeight: 800 }} data-testid="menu-on-menuply">
          {live.length ? (shown ? `On Menuply: yes, ${shown.count} items` : "On Menuply: yes") : restaurant.chain_id ? "This is a chain store: its menu comes from the chain. Open the page to see it." : "On Menuply: no"}
        </div>
        {live.length && notShown > 0 ? (
          <div style={muted} data-testid="menu-not-published">
            {notShown} hidden {notShown === 1 ? "item" : "items"}, not published{notShownMenus.length ? ` (${notShownMenus.join(", ")})` : ""}. Nothing was deleted.
          </div>
        ) : null}
        <div style={row}>
          {live.length || restaurant.chain_id ? <a href={`/public/restaurants/${rid}/menu`} target="_blank" rel="noopener noreferrer" style={button}>View menu ↗</a> : null}
          {live.length ? <Link to={`/owner/restaurant-manager?restaurant=${rid}&section=menus`} style={button}>Edit live menu</Link> : null}
          {!adding && (live.length || job || sent) ? <button type="button" style={button} onClick={() => setAdding(true)}>{live.length ? "Replace or add to it" : "Get a different menu"}</button> : null}
        </div>
      </div>

      {busy ? <div style={card} role="status">{busy}</div> : null}
      {error ? <div style={{ ...card, borderColor: "#fecaca", color: "#b91c1c" }} role="alert">{error}</div> : null}
      {emptyRead ? <div style={card}>The last read found no menu items. Try photos or paste the menu text.</div> : null}

      {outcome ? <MenuSendResult result={outcome} /> : null}

      {!outcome && ck?.placement_error ? <div style={{ ...card, borderColor: "#fecaca", color: "#b91c1c" }}>{ck.placement_error}</div> : null}

      {!outcome && rejected ? (
        <div style={{ ...card, borderColor: "#fecaca", color: "#b91c1c" }} data-testid="menu-rejected">
          <strong>The last menu you sent was rejected. Nothing from it was published.</strong>
          {ck.reason ? <div>{ck.reason}</div> : null}
        </div>
      ) : null}

      {sent && !adding && !outcome ? (
        <div style={card}>
          {ck?.status === "held" ? (
            <>
              <strong>Not published yet: it needs your decision.</strong>
              {ck.reason ? <div>{ck.reason}</div> : null}
              <div style={row}><Link to="/owner/menus" style={primary(false)}>Decide it</Link></div>
            </>
          ) : ck?.needs_check ? (
            <>
              <strong>Not published yet: check it against the original.</strong>
              <div style={row}><Link to="/owner/menus" style={primary(false)}>Check and publish</Link></div>
            </>
          ) : (
            <>
              <strong>CK is checking it{live.length ? "" : ". Not live yet"}.</strong>
              <div style={muted}>It publishes by itself, usually within 10 minutes. This page updates.</div>
            </>
          )}
        </div>
      ) : null}

      {job && !adding ? <Pending job={job} busy={busy} run={run} rid={rid} onAddSource={() => setAdding(true)} onOutcome={setOutcome} panelSlot={panelSlot} /> : null}

      {adding || (!live.length && !job && !sent) ? getMenu : null}
      {adding ? <div style={row}><button type="button" style={button} onClick={() => setAdding(false)}>Cancel</button></div> : null}
    </div>
    {beside ? <SourceColumn slotRef={setPanelSlot} /> : null}
    </div>
  );
}

function Pending({ job, busy, run, rid, onAddSource, onOutcome, panelSlot }) {
  const items = itemsOf(job);
  const [revision, setRevision] = useState(0);
  const [slot, setSlot] = useState(null);
  const [failedRead, setFailedRead] = useState(null);
  const [sendCheck, setSendCheck] = useState(null);
  const [status, setStatus] = useState({ required: false, verified: false });
  const [editing, setEditing] = useState(false);
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [choices, setChoices] = useState({ add_mode: job.scope?.add_mode || "", tab_name: job.scope?.tab_name || "", existing_tab_name: job.scope?.existing_tab_name || "", replace_confirmed: job.scope?.replace_confirmed === true });
  const [placement, setPlacement] = useState(null);
  const [additions, setAdditions] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const patchChoices = useCallback((patch) => setChoices((c) => ({ ...c, ...patch })), []);
  const sending = useRef(false);

  if (needsMenubot(job) || !items.length) {
    return (
      <div style={card}>
        <strong>A menu is waiting, and it needs the full Menubot page.</strong>
        <div style={row}><Link to={`/owner/menubot?job=${encodeURIComponent(job.id)}`} style={button}>Open it in Menubot</Link></div>
      </div>
    );
  }

  const applying = job.status === "applying";
  // When some dishes are already live, the list is the new ones; "Show all" brings back everything read.
  const onlyNew = Boolean(placement?.has_menu) && additions?.already_on_menu > 0 && choices.add_mode !== "replace";
  const listed = onlyNew && !showAll ? additions.new_items : items;
  const mode = choices.add_mode || placement?.default_mode || "add";
  const choicesActive = Boolean(placement?.has_menu);
  const choicesBlocked = choicesActive && ((mode === "tab" && !String(choices.tab_name || "").trim()) || (mode === "replace" && choices.replace_confirmed !== true));
  const needsLarge = Boolean(job.preview_plan?.requires_confirmation);
  const needsCheck = Boolean(job.research_report?.quality) && status.required && !status.verified && !sendCheck;
  const blocked = Boolean(busy) || applying || editing || needsCheck || choicesBlocked || (needsLarge && !confirmLarge);

  const send = () => {
    if (sending.current) return;
    sending.current = true;
    run("Publishing…", async () => {
      try {
        if (sendCheck && !status.verified) await sendCheck.confirm();
        if (choicesActive) {
          await updateKnowledgeBotJob(job.id, {
            scope: { ...(job.scope || {}), add_mode: mode, tab_name: String(choices.tab_name || "").trim(), existing_tab_name: String(choices.existing_tab_name || "").trim(), replace_confirmed: mode === "replace" && choices.replace_confirmed === true },
          });
        }
        const sentNow = await asRestaurant(rid, () => applyKnowledgeBotJob(job.id, { confirm_large: confirmLarge }));
        const result = sentNow?.apply_result || (await getKnowledgeBotJob(job.id))?.job?.apply_result;
        if (result && Object.keys(result).length) onOutcome(result);
      } finally {
        sending.current = false;
      }
    });
  };

  const save = (next) => run("Saving your changes…", async () => {
    await saveKnowledgeBotMenuItems(job.id, next);
    await getKnowledgeBotJob(job.id);
    setEditing(false);
    setRevision((n) => n + 1);
  });

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={card}>
        <strong style={{ fontSize: 16 }}>A menu is waiting for you: {onlyNew ? `${additions.new_items.length} new, ${additions.already_on_menu} already live` : `${items.length} items`}</strong>
        {job.error_message ? <div style={{ fontSize: 13, color: "#b91c1c" }}>{job.error_message}</div> : null}
        {failedRead ? (
          <div role="alert" style={{ color: "#b91c1c", fontSize: 14 }}>
            <strong>This menu can't be sent: it was read too badly.</strong> Get a clearer one (screenshots of each column work well), or paste the text.
            <div style={muted}>{failedRead}</div>
            <button type="button" style={{ ...button, marginTop: 8 }} onClick={onAddSource}>Get a clearer menu</button>
          </div>
        ) : null}
      </div>

      <MenubotVerification compact jobId={job.id} revision={revision} canEdit={false} onStatus={setStatus} onReady={setSendCheck} onFailed={setFailedRead} shortcutSlot={slot} onAddSources={onAddSource} panelSlot={panelSlot} />

      {editing ? (
        <MenuEditor items={items} saving={Boolean(busy)} onSave={save} onCancel={() => setEditing(false)} />
      ) : (
        <div style={card}>
          <strong>{onlyNew && !showAll ? "New menu items" : "Menu items"}</strong>
          <div style={{ maxHeight: 420, overflow: "auto" }}>
            {listed.map((item, i) => (
              <div key={`${item.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, padding: "3px 0" }}>
                <span>{item.name}{item.section ? <span style={muted}> · {item.section}</span> : null}</span>
                <span>{item.price == null || item.price === "" ? "no price" : `$${Number(item.price).toFixed(2)}`}</span>
              </div>
            ))}
          </div>
          <div style={row}>
            <button type="button" style={button} disabled={Boolean(busy) || applying} onClick={() => setEditing(true)}>Modify items</button>
            {onlyNew ? <button type="button" style={button} onClick={() => setShowAll((v) => !v)}>{showAll ? "Show only new" : `Show all ${items.length} read`}</button> : null}
          </div>
        </div>
      )}

      <div style={card}>
        <MenuAddChoices restaurantId={rid} dishCount={items.length} value={choices} onChange={patchChoices} onInfo={setPlacement} disabled={Boolean(busy)} jobId={job.id} revision={`${revision}:${job.updated_at || ""}`} onAdditions={setAdditions} hideList={onlyNew && !showAll} />
        <div ref={setSlot} />
        {needsLarge ? (
          <label style={{ fontSize: 13 }}><input type="checkbox" checked={confirmLarge} onChange={(e) => setConfirmLarge(e.target.checked)} /> This is a large change. I want to send it.</label>
        ) : null}
        {failedRead ? null : (
          <div style={row}>
            <button type="button" style={{ ...primary(blocked), fontSize: 16, padding: "12px 20px" }} disabled={blocked} onClick={send}>
              {applying ? "Publishing…" : "Publish"}
            </button>
          </div>
        )}
        <div style={row}><Link to={`/owner/menubot?job=${encodeURIComponent(job.id)}`} style={muted}>More options in Menubot (including rejecting this menu)</Link></div>
      </div>
    </div>
  );
}
