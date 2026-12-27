/**
 * My Availability on Profile (web follows the app: AvailabilityCard, plan 41, Andre 2026-11-12/13).
 * Plan 58 (Andre 2026-11-18): "Available" is passive (findable; never picked) and vibes are active.
 * One right-now vibe at a time (Hungry now · ✨ Feeling Social · your own words ≤ 80) for 2, 4 or 8
 * hours; today's meals, Up for coffee and Happy Hour bound 🍸 (with an optional bar or restaurant:
 * Menuply's type-ahead, or the typed name), one tap each. No other day: that is a plan (Andre
 * 2026-11-28: "do away with another day - that is why we have create event/plans").
 * Replaces the old "Your vibe" chips. Being findable is the passive baseline ("Available" is never
 * shown). Rows: Hungry now · Up for a meal or coffee (day + meal) · Eating at home (day + meal, then
 * Just me or who can ask, with a safety note first) · Pause. Active rows report "Open for X · Day",
 * each with Remove. Going to a restaurant is a plan, not a vibe: it lives on the Social Calendar.
 * Hungry now asks "Hungry now for?" first (optional, Andre 2026-11-14): a food, a restaurant or a
 * dish, with name suggestions while typing; the server fixes misspellings. Skip = plain Hungry now.
 * Plain text links only: no oval pills, no green pills, no full-width buttons (Andre 2026-11-06/12).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import AskForReview from "../../../components/AskForReview.jsx";
import {
  clearHungryNow,
  clearUpFor,
  createSocialPlan,
  deleteSocialPlan,
  getAvailability,
  getCravingFoods,
  getCravingOffers,
  listMyCircles,
  listMySocialPlans,
  postHungryNow,
  postHappyHour,
  postUpFor,
  setAvailability,
  setRightNowVibe,
  suggestHungryFor,
} from "../../../lib/consumerApi.js";
import {
  atHomePlanBody,
  atHomePlans,
  availabilityLine,
  circlesFrom,
  CUSTOM_VIBE_MAX,
  TREAT_VIBES,
  dayLabel,
  DEFAULT_VIBE_HOURS,
  homeLine,
  MEAL_KEYS,
  MEAL_NAMES,
  nextDays,
  parseAvailability,
  PAUSE_CHOICES,
  COFFEE_ENDS,
  HAPPY_HOUR_BOUND,
  HAPPY_HOUR_ENDS,
  mealsAheadToday,
  mealTimerLabel,
  upForLine,
  untilLabel,
  VIBE_HOURS,
  VIBE_KINDS,
  ymd,
} from "../../../lib/myVibe.js";
import { discoverLabelOf } from "../../../lib/discoverLevels.js";
import { searchReportPlaces } from "../../../lib/foodActivityApi.js";
import { AppDiscoverabilityCard } from "./AppProfileCards.jsx";
import OnTheWayModal from "../../../components/social/OnTheWayModal.jsx";
import OtwText from "../../../components/social/OtwText.jsx";
import CravingPicker from "./CravingPicker.jsx";
import { withoutHungry, withoutSocial, withoutUpFor, withSlot, withUpFor } from "../../../lib/vibeNow.js";

const C = {
  accent: "#0f7a24",
  text: "#111613",
  muted: "#5c665f",
  border: "#e1e6e1",
  background: "#ffffff",
  hungry: "#b4441c",
  danger: "#b42318",
};

export default function MyVibeCard({ discover = null, onDiscover }) {
  const [state, setState] = useState(null);
  const [homes, setHomes] = useState([]);
  const [circles, setCircles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // 2026-11-23 (plan 73 PM1b): the custom vibe text CK blocked, for "Ask for review".
  const [blocked, setBlocked] = useState(null); // { code, text }
  const [now, setNow] = useState(() => Date.now());
  // One picker open at a time, inline under the rows: "vibe" | "hungry" | "hh" | "home" | "pause" | null.
  const [panel, setPanel] = useState(null);
  const [vibeStart, setVibeStart] = useState(null);
  const [hungryHours, setHungryHours] = useState(DEFAULT_VIBE_HOURS);
  const [day, setDay] = useState(0);
  const [homeMeal, setHomeMeal] = useState(null);
  const [homeWho, setHomeWho] = useState(null);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [level, setLevel] = useState(discover);

  const loadAll = useCallback(async () => {
    const [a, plans, circ] = await Promise.all([
      getAvailability().then(parseAvailability),
      listMySocialPlans("upcoming").then(atHomePlans).catch(() => null),
      listMyCircles().then(circlesFrom).catch(() => null),
    ]);
    return { a, plans, circ };
  }, []);

  // 2026-12-05: a read that started before a tap must not bring the old vibe back.
  const edits = useRef(0);

  useEffect(() => {
    let alive = true;
    const at = edits.current;
    loadAll()
      .then(({ a, plans, circ }) => {
        if (!alive) return;
        if (at === edits.current) setState(a);
        if (plans) setHomes(plans);
        if (circ) setCircles(circ);
      })
      .catch((err) => alive && setError(err?.message || "Couldn’t load your vibe."));
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [loadAll]);

  // Craving: its choices load only while the server has it on for this diner; otherwise nothing shows.
  const [cravingChoices, setCravingChoices] = useState([]);
  const [cravingOffers, setCravingOffers] = useState([]);
  useEffect(() => {
    let alive = true;
    Promise.resolve(getCravingFoods?.())
      .then((b) => alive && setCravingChoices(Array.isArray(b?.foods) ? b.foods : []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const cravingNow = state?.activeVibe?.kind === "craving" ? state.activeVibe : null;
  useEffect(() => {
    if (!cravingNow) {
      setCravingOffers([]);
      return undefined;
    }
    let alive = true;
    Promise.resolve(getCravingOffers?.())
      .then((b) => alive && setCravingOffers(Array.isArray(b?.offers) ? b.offers : []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cravingNow?.label, cravingNow?.until]);

  function closePanel() {
    setPanel(null);
    setVibeStart(null);
    setDay(0);
    setHomeMeal(null);
    setHomeWho(null);
  }

  function show(a) {
    edits.current += 1;
    setState(a);
    setNow(Date.now());
  }

  /**
   * 2026-12-05 (Andre: "My Vibe status updates without delay"): with `preview`, the new vibe shows on
   * the click itself; the save runs behind it and a failure puts the old one back. The server's answer
   * is shown as soon as it lands and never waits on the plans or circles lists.
   */
  async function run(change, blockedText = null, preview = null) {
    setBusy(true);
    setError("");
    setBlocked(null);
    const before = state;
    if (preview && before) {
      show(preview(before));
      closePanel();
    }
    try {
      const result = await change();
      // The vibe and pause saves answer with the new state; the others are read back.
      show(parseAvailability(result) || (await getAvailability().then(parseAvailability)));
      closePanel();
      listMySocialPlans("upcoming")
        .then((r) => setHomes(atHomePlans(r)))
        .catch(() => {});
    } catch (err) {
      if (preview && before) show(before);
      setError(err?.message || "Something went wrong. Try again.");
      const code = err?.payload?.code || err?.code;
      if (blockedText && code) setBlocked({ code, text: blockedText });
    } finally {
      setBusy(false);
    }
  }

  const shownLevel = discover || level;
  const paused = !!state && !state.available;
  const custom = state?.activeVibe?.kind === "custom" ? state.activeVibe : null;
  const treat = state?.treatVibe ? TREAT_VIBES.find((t) => t.kind === state.treatVibe) : null;
  // 🚶 On the Way (plan 85, 2026-12-04): 1 hour; × cancels.
  const onTheWay = state?.activeVibe?.kind === "on_the_way" ? state.activeVibe : null;
  const [otwOpen, setOtwOpen] = useState(false);
  const active = !!state && (state.hungry || state.upFor.length > 0 || homes.length > 0 || state.feelingSocial || !!custom || !!treat || !!onTheWay || !!cravingNow);
  const days = nextDays(now);
  const today = ymd(new Date(now));
  // 2026-11-28: today only — meals still ahead, coffee to 5 PM, Happy Hour bound 🍸 to 9 PM.
  const nowDate = new Date(now);
  const minutesNow = nowDate.getHours() * 60 + nowDate.getMinutes();
  const upToday = new Set((state?.upFor ?? []).filter((u) => u.date === today).map((u) => u.window));
  const hhToday = (state?.upFor ?? []).find((u) => u.date === today && u.window === "happy_hour") ?? null;
  const until = (kind) => (state?.activeVibe?.kind === kind ? untilLabel(state.activeVibe.until, now) : null);

  function openVibe(kind, text = "") {
    closePanel();
    setVibeStart({ kind, text });
    setPanel("vibe");
  }

  /** Hungry now goes on to "Hungry now for?"; the others are set here (one at a time). */
  function setVibe(choice) {
    if (choice.kind === "hungry") {
      setHungryHours(choice.hours);
      setVibeStart(null);
      setPanel("hungry");
      return;
    }
    // My own words wait for CK's answer; the others show right away.
    void run(() => setRightNowVibe(choice), choice.kind === "custom" ? choice.text : null, choice.kind === "custom" ? null : withSlot(choice.kind, { hours: choice.hours }));
  }

  return (
    <div style={st.card} data-testid="vibe-card">
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={st.eyebrow}>My Availability</h2>
          {paused ? (
            <p style={st.title} data-testid="availability-current">
              {availabilityLine(state, now)}
            </p>
          ) : null}
        </div>
        {busy ? <span style={st.muted}>Saving…</span> : null}
      </div>

      {shownLevel === "hidden" ? (
        <p style={st.status} data-testid="availability-status">
          You’re Hidden: nobody sees you in food search.
        </p>
      ) : paused ? (
        <p style={st.status} data-testid="availability-status">
          Your Connects don’t see a vibe and you’re not in food search. It switches back on by itself.
        </p>
      ) : null}
      {!state && !error ? <p style={st.status}>Loading…</p> : null}

      {state && paused ? (
        <button type="button" style={st.link} disabled={busy} onClick={() => run(() => setAvailability({ pause: "resume" }))} data-testid="availability-resume">
          Turn back on
        </button>
      ) : null}

      {state && !paused ? (
        <>
          {active ? (
            <div data-testid="my-vibe-active">
              {state.hungry ? (
                <Row
                  // 2026-11-19 (Andre): "Hungry Now - [food]".
                  label={state.hungryFor ? `Hungry Now - ${state.hungryFor}` : "Hungry now"}
                  until={until("hungry")}
                  color={C.hungry}
                  testId="my-vibe-hungry"
                  onChange={() => openVibe("hungry")}
                  onRemove={() => run(() => clearHungryNow(), null, withoutHungry)}
                  busy={busy}
                />
              ) : null}
              {state.feelingSocial ? (
                <Row
                  label="✨ Feeling Social"
                  until={until("feeling_social")}
                  testId="my-vibe-social"
                  onChange={() => openVibe("feeling_social")}
                  onRemove={() => run(() => setAvailability({ feeling_social: false }), null, withoutSocial)}
                  busy={busy}
                />
              ) : null}
              {onTheWay ? (
                <Row
                  // 2026-12-04 (Andre): inside My Vibe it says where.
                  label={onTheWay.onTheWay ? <OtwText run={onTheWay.onTheWay} /> : onTheWay.label}
                  until={until("on_the_way")}
                  testId="my-vibe-on-the-way"
                  onRemove={() => run(() => setRightNowVibe({ kind: null }), null, withSlot(null))}
                  busy={busy}
                />
              ) : null}
              {treat ? (
                <Row
                  label={treat.label}
                  until={until(treat.kind)}
                  testId={`my-vibe-${treat.kind}`}
                  onChange={() => openVibe(treat.kind)}
                  onRemove={() => run(() => setRightNowVibe({ kind: null }), null, withSlot(null))}
                  busy={busy}
                />
              ) : null}
              {cravingNow ? (
                <>
                  <Row
                    label={cravingNow.label}
                    until={until("craving")}
                    testId="my-vibe-craving"
                    onChange={cravingChoices.length ? () => (closePanel(), setPanel("craving")) : undefined}
                    onRemove={() => run(() => setRightNowVibe({ kind: null }), null, withSlot(null))}
                    busy={busy}
                  />
                  {cravingOffers.map((o) => (
                    <p key={o.id} style={st.status} data-testid={`craving-offer-${o.id}`}>
                      <a href={`/restaurants/${o.restaurant_slug || o.restaurant_id}`} style={st.link}>
                        {o.restaurant_name}
                      </a>
                      {` · ${o.title}`}
                    </p>
                  ))}
                </>
              ) : null}
              {custom ? (
                <Row
                  label={`“${custom.label}”`}
                  until={until("custom")}
                  testId="my-vibe-custom"
                  onChange={() => openVibe("custom", custom.label)}
                  onRemove={() => run(() => setRightNowVibe({ kind: null }), null, withSlot(null))}
                  busy={busy}
                />
              ) : null}
              {state.upFor.map((u) => (
                <Row
                  key={`${u.date}-${u.window}`}
                  label={upForLine(u, now)}
                  until={mealTimerLabel(u, now)}
                  testId={`my-vibe-upfor-${u.date}-${u.window}`}
                  changeTestId={`my-vibe-upfor-change-${u.date}-${u.window}`}
                  // Only today's Happy Hour has something to change (where); the rest is Remove.
                  onChange={u.window === "happy_hour" && u.date === today ? () => (closePanel(), setPanel("hh")) : undefined}
                  onRemove={() => run(() => clearUpFor(u.window, u.date === today ? null : u.date), null, withoutUpFor(u.date, [u.window]))}
                  busy={busy}
                />
              ))}
              {homes.map((p) => (
                <Row key={p.key} label={homeLine(p, now, circles)} testId={`my-vibe-home-${p.id}`} onRemove={() => run(() => deleteSocialPlan(p.source, p.id))} busy={busy} />
              ))}
            </div>
          ) : (
            <p style={st.status} data-testid="my-vibe-none">
              Available: people can find you. Pick a vibe below to show first.
            </p>
          )}

          <div style={st.choices}>
            {panel === "vibe" ? (
              <VibePicker
                start={vibeStart}
                replacing={state.activeVibe && state.activeVibe.kind !== vibeStart?.kind ? state.activeVibe.label : null}
                busy={busy}
                onCancel={closePanel}
                onSet={setVibe}
                onOnTheWay={() => (closePanel(), setOtwOpen(true))}
              />
            ) : null}
            {panel === "hungry" ? <HungryFor busy={busy} onSet={(food) => run(() => postHungryNow(food, hungryHours), null, withSlot("hungry", { hours: hungryHours, food }))} /> : null}
            {otwOpen ? <OnTheWayModal onClose={() => setOtwOpen(false)} onChanged={(saved) => run(async () => saved)} /> : null}
            {!state.hungry ? (
              <Choice label="Hungry now" action="Set ›" busy={busy} onClick={() => openVibe("hungry")} testId="my-vibe-set-hungry" />
            ) : null}
            {cravingChoices.length && !cravingNow && panel !== "craving" ? (
              <Choice label="Craving" note="What are you in the mood for?" action="Pick ›" busy={busy} onClick={() => (closePanel(), setPanel("craving"))} testId="my-vibe-set-craving" />
            ) : null}
            {panel === "craving" ? <CravingPicker choices={cravingChoices} busy={busy} onCancel={closePanel} onSet={(choice) => run(() => setRightNowVibe(choice))} /> : null}
            {/* 2026-12-04 (Andre): 🚶 On the Way is a vibe to set, near the top. */}
            {!onTheWay ? (
              <Choice label="🚶 On the Way" note="To a restaurant, for 1 hour" action="Pick ›" busy={busy} onClick={() => (closePanel(), setOtwOpen(true))} testId="my-vibe-set-on-the-way" />
            ) : null}
            {mealsAheadToday(now)
              .filter((m) => !upToday.has(m))
              .map((m) => (
                <Choice key={m} label={`Up for ${MEAL_NAMES[m].toLowerCase()}`} action="Set ›" busy={busy} onClick={() => run(() => postUpFor(m, null), null, withUpFor(today, [m]))} testId={`my-vibe-quick-${m}`} />
              ))}
            {!upToday.has("coffee") && minutesNow < COFFEE_ENDS ? (
              <Choice label="Up for coffee" action="Set ›" busy={busy} onClick={() => run(() => postUpFor("coffee", null), null, withUpFor(today, ["coffee"]))} testId="my-vibe-quick-coffee" />
            ) : null}
            {!upToday.has("happy_hour") && minutesNow < HAPPY_HOUR_ENDS ? (
              <Choice
                label={HAPPY_HOUR_BOUND}
                action={panel === "hh" ? "Close" : "Pick ›"}
                busy={busy}
                onClick={() => (panel === "hh" ? closePanel() : (closePanel(), setPanel("hh")))}
                testId="my-vibe-quick-happy_hour"
              />
            ) : null}
            {panel === "hh" ? <HappyHourWhere place={hhToday?.place ?? null} busy={busy} onPick={(place) => run(() => postHappyHour(place), null, withUpFor(today, ["happy_hour"], place))} /> : null}
            <Choice label="Eating at home" action={panel === "home" ? "Close" : "Pick ›"} busy={busy} onClick={() => (panel === "home" ? closePanel() : (closePanel(), setPanel("home")))} testId="my-vibe-set-home" />
            {panel === "home" ? (
              <div style={st.panel} data-testid="my-vibe-home-sheet">
                {!homeMeal ? (
                  <>
                    <p style={st.panelTitle}>Eating at home</p>
                    <DayStrip days={days} now={now} value={day} onChange={setDay} testPrefix="my-vibe-home-day" />
                    {MEAL_KEYS.map((m) => (
                      <Choice key={m} label={MEAL_NAMES[m]} action="›" busy={busy} onClick={() => setHomeMeal(m)} testId={`my-vibe-home-meal-${m}`} />
                    ))}
                  </>
                ) : !homeWho ? (
                  <>
                    <p style={st.panelTitle}>Who can ask to join?</p>
                    <p style={st.status}>
                      {MEAL_NAMES[homeMeal]} · {dayLabel(days[day], now)}
                    </p>
                    <Choice
                      label="Just me"
                      action="›"
                      busy={busy}
                      onClick={() => run(() => createSocialPlan(atHomePlanBody({ date: days[day], meal: homeMeal, who: "just_me" })))}
                      testId="my-vibe-home-who-just-me"
                    />
                    {[{ circleId: null, label: "My Connects" }, ...circles.map((c) => ({ circleId: c.id, label: c.name }))].map((w) => (
                      <Choice key={w.circleId ?? "connects"} label={w.label} action="›" busy={busy} onClick={() => setHomeWho(w)} testId={`my-vibe-home-who-${w.circleId ?? "connects"}`} />
                    ))}
                    <button type="button" style={st.quiet} onClick={() => setHomeMeal(null)} data-testid="my-vibe-home-back">
                      Back
                    </button>
                  </>
                ) : (
                  <>
                    <p style={st.panelTitle}>Before you open your home</p>
                    <p style={st.body} data-testid="my-vibe-home-warning">
                      {homeWho.label} can ask to join you at home. Only say yes to people you know and trust, and share your address only after you say yes. Nobody sees where you live until then.
                    </p>
                    <Choice
                      label="OK, let them ask"
                      action="›"
                      busy={busy}
                      onClick={() => run(() => createSocialPlan(atHomePlanBody({ date: days[day], meal: homeMeal, who: "ask", circleId: homeWho.circleId })))}
                      testId="my-vibe-home-confirm"
                    />
                    <button type="button" style={st.quiet} onClick={() => setHomeWho(null)} data-testid="my-vibe-home-who-back">
                      Back
                    </button>
                  </>
                )}
              </div>
            ) : null}
            {/* Feeling Social (mig 0445, 18+) and your own words (plan 58) sit with the other vibes. */}
            {!state.feelingSocial ? (
              <Choice label="✨ Feeling Social" note="Open to meeting new people" action="Turn on ›" busy={busy} onClick={() => openVibe("feeling_social")} testId="my-vibe-set-social" />
            ) : null}
            {/* 2026-11-28 (plan 79): 😋 Treat me · 🙌 My treat (18+). */}
            {TREAT_VIBES.filter((t) => t.kind !== treat?.kind).map((t) => (
              <Choice key={t.kind} label={t.label} note={t.note} action="Turn on ›" busy={busy} onClick={() => openVibe(t.kind)} testId={`my-vibe-set-${t.kind}`} />
            ))}
            <Choice
              label="Write your own vibe"
              note="Like “Up for late night tacos”"
              action="Write ›"
              busy={busy}
              onClick={() => openVibe("custom", custom?.label || "")}
              testId="my-vibe-set-custom"
            />
            {panel === "pause" ? (
              <div style={st.panel} data-testid="availability-pause-list">
                <p style={st.forLabel}>Pause for</p>
                {PAUSE_CHOICES.map((c) => (
                  <button key={c.key} type="button" style={{ ...st.link, display: "block", minHeight: 36 }} disabled={busy} onClick={() => run(() => setAvailability({ pause: c.key }))} data-testid={`availability-pause-${c.key}`}>
                    {c.label}
                  </button>
                ))}
                <button type="button" style={st.quiet} onClick={closePanel} data-testid="availability-pause-cancel">
                  Cancel
                </button>
              </div>
            ) : (
              <Choice label="Pause" action="›" busy={busy} onClick={() => (closePanel(), setPanel("pause"))} testId="availability-pause" />
            )}
          </div>
        </>
      ) : null}

      {error ? (
        <p style={st.error} role="alert" data-testid="availability-error">
          {error}
        </p>
      ) : null}
      {error && blocked ? <AskForReview surface="vibe" code={blocked.code} text={blocked.text} /> : null}

      <button type="button" aria-expanded={discoverOpen} onClick={() => setDiscoverOpen((v) => !v)} style={st.who} data-testid="vibe-who-sees">
        <span style={{ flex: 1, textAlign: "left", color: C.muted }}>Who can find you</span>
        <span style={{ color: C.accent }}>{`${discoverLabelOf(shownLevel)} ${discoverOpen ? "⌃" : "›"}`}</span>
      </button>
      {discoverOpen ? (
        <AppDiscoverabilityCard
          startOpen
          onChange={(l) => {
            setLevel(l);
            onDiscover?.(l);
          }}
        />
      ) : null}
    </div>
  );
}

/** "Hungry now for?" — optional; suggestions fill the box; Skip or Done. */
function HungryFor({ busy, onSet }) {
  const [food, setFood] = useState("");
  const [picked, setPicked] = useState(null);
  const [matches, setMatches] = useState([]);
  const asked = useRef(0);
  const q = food.trim();
  useEffect(() => {
    if (q.length < 2 || q === picked) return undefined;
    const n = ++asked.current;
    const timer = setTimeout(() => {
      suggestHungryFor(q)
        .then((b) => n === asked.current && setMatches((Array.isArray(b?.suggestions) ? b.suggestions : []).filter((x) => typeof x?.name === "string" && x.name.trim())))
        .catch(() => n === asked.current && setMatches([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [q, picked]);
  const shown = q.length >= 2 && q !== picked ? matches.slice(0, 5) : [];
  return (
    <div style={st.panel} data-testid="hungry-for-sheet">
      {/* 2026-11-19 (Andre): "Hungry Now - [food]", as few words as possible. */}
      <p style={st.panelTitle}>Hungry Now -</p>
      <p style={st.status}>Optional</p>
      <input
        value={food}
        onChange={(e) => {
          setFood(e.target.value);
          setPicked(null);
          if (e.target.value.trim().length < 2) setMatches([]);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSet(food);
        }}
        placeholder="Pizza, Thai, Chipotle…"
        maxLength={40}
        autoComplete="off"
        autoFocus
        aria-label="Hungry Now - food"
        style={st.input}
        data-testid="hungry-for-input"
      />
      {shown.length ? (
        <div data-testid="hungry-for-suggestions">
          {shown.map((m, i) => (
            <button
              key={`${m.kind}-${m.name}`}
              type="button"
              style={st.match}
              onClick={() => {
                setFood(m.name);
                setPicked(m.name);
                setMatches([]);
              }}
              data-testid={`hungry-for-suggestion-${i}`}
            >
              {m.name}
            </button>
          ))}
        </div>
      ) : null}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 40 }}>
        <button type="button" style={st.quiet} disabled={busy} onClick={() => onSet(null)} data-testid="hungry-for-skip">
          Skip
        </button>
        <button type="button" style={{ ...st.link, fontSize: 16, alignSelf: "center" }} disabled={busy} onClick={() => onSet(food)} data-testid="hungry-for-done">
          Done
        </button>
      </div>
    </div>
  );
}

/**
 * Happy Hour bound 🍸 · Where? (Andre 2026-11-28): optional. The same restaurant type-ahead as Invite
 * to Eat (a Menuply restaurant links by id), or the typed name ("Not on Menuply yet"), or no place.
 */
function HappyHourWhere({ place, busy, onPick }) {
  const [q, setQ] = useState(place?.name ?? "");
  const [results, setResults] = useState([]);
  const typed = q.trim().replace(/\s+/g, " ").slice(0, 120);
  useEffect(() => {
    if (typed.length < 2) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      searchReportPlaces({ type: "restaurant", q: typed, limit: 6 })
        .then((r) => alive && setResults(r.results || []))
        .catch(() => alive && setResults([]));
    }, 220);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [typed]);
  const rows = typed.length >= 2
    ? results.flatMap((r) => {
        const id = Number(r.restaurant_id ?? r.id);
        const name = String(r.restaurant_name || r.name || "").trim();
        return id > 0 && name ? [{ id, name, where: [r.city, r.state].filter(Boolean).join(", ") }] : [];
      })
    : [];
  const exact = rows.some((r) => r.name.toLowerCase() === typed.toLowerCase());
  return (
    <div style={st.panel} data-testid="my-vibe-hh-sheet">
      <p style={st.panelTitle}>{HAPPY_HOUR_BOUND}</p>
      <p style={st.status}>Where? Optional. Your Connects see it.</p>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Bar or restaurant"
        maxLength={120}
        autoComplete="off"
        aria-label="Happy Hour bar or restaurant"
        style={st.input}
        data-testid="my-vibe-hh-search"
      />
      {rows.map((r) => (
        <Choice key={r.id} label={r.name} note={r.where || null} action="›" busy={busy} onClick={() => onPick({ name: r.name, restaurantId: r.id })} testId={`my-vibe-hh-place-${r.id}`} />
      ))}
      {typed.length >= 2 && !exact ? (
        <Choice label={`Use “${typed}”`} note="Not on Menuply yet" action="›" busy={busy} onClick={() => onPick({ name: typed, restaurantId: null })} testId="my-vibe-hh-place-typed" />
      ) : null}
      <button type="button" style={st.link} disabled={busy} onClick={() => onPick(null)} data-testid="my-vibe-hh-no-place">
        {place ? "Remove the place ›" : "No place, just Happy Hour ›"}
      </button>
    </div>
  );
}

function Row({ label, until = null, color = C.text, onChange, onRemove, busy, testId, changeTestId }) {
  return (
    <div style={st.row} data-testid={testId}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ ...st.rowText, color, display: "block" }}>{label}</span>
        {until ? <span style={st.until}>{until}</span> : null}
      </span>
      {onChange ? (
        <button type="button" style={{ ...st.link, alignSelf: "center" }} disabled={busy} onClick={onChange} data-testid={changeTestId || `${testId}-change`}>
          Change
        </button>
      ) : null}
      <button type="button" style={{ ...st.link, alignSelf: "center" }} disabled={busy} onClick={onRemove} data-testid={`${testId}-remove`}>
        Remove
      </button>
    </div>
  );
}

function Choice({ label, note = null, action, onClick, busy, testId }) {
  return (
    <button type="button" style={st.choice} disabled={busy} onClick={onClick} data-testid={testId}>
      <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
        <span style={{ color: C.text, fontSize: 16 }}>{label}</span>
        {note ? <span style={{ color: C.muted, fontSize: 13 }}>{note}</span> : null}
      </span>
      <span style={{ color: C.accent, fontWeight: 700, fontSize: 14 }}>{action}</span>
    </button>
  );
}

/** A round radio mark (the same look as How discoverable are you?), never an oval pill. */
export function RadioMark({ on }) {
  return <span style={{ ...st.radio, ...(on ? st.radioOn : null) }}>{on ? <span style={st.radioDot} /> : null}</span>;
}

function Radio({ on, label, note = null, onClick, testId }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} style={st.radioOption} data-testid={testId}>
      <RadioMark on={on} />
      <span style={{ display: "flex", flexDirection: "column", gap: 1, textAlign: "left" }}>
        <span style={{ fontSize: 16, color: C.text }}>{label}</span>
        {note ? <span style={{ fontSize: 13, color: C.muted }}>{note}</span> : null}
      </span>
    </button>
  );
}

const ON_THE_WAY = { kind: "on_the_way", label: "🚶 On the Way", note: "To a restaurant, for 1 hour" };

/**
 * Your vibe right now (plan 58): one at a time — Hungry now, ✨ Feeling Social or your own words
 * (≤ 80) — for 2, 4 or 8 hours (4 to start). Ends by itself; setting one replaces the one you have.
 */
function VibePicker({ start, replacing, busy, onCancel, onSet, onOnTheWay }) {
  const [kind, setKind] = useState(start?.kind || "hungry");
  const [text, setText] = useState(start?.kind === "custom" ? start.text || "" : "");
  const [hours, setHours] = useState(DEFAULT_VIBE_HOURS);
  const clean = text.replace(/\s+/g, " ").trim();
  const ready = kind !== "custom" || (clean.length > 0 && [...clean].length <= CUSTOM_VIBE_MAX);
  // 2026-12-04 (Andre): 🚶 On the Way is a vibe here too; it goes on to pick the place (always 1 hour).
  const heading = kind === "on_the_way";
  return (
    <div style={st.panel} data-testid="right-now-vibe-sheet">
      <p style={st.panelTitle}>Your vibe right now</p>
      <div role="radiogroup">
        {[VIBE_KINDS[0], ON_THE_WAY, ...VIBE_KINDS.slice(1)].map((k) => (
          <Radio key={k.kind} on={kind === k.kind} label={k.label} note={k.note} onClick={() => setKind(k.kind)} testId={`vibe-kind-${k.kind}`} />
        ))}
      </div>
      {kind === "custom" ? (
        <>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Up for late night tacos"
            maxLength={CUSTOM_VIBE_MAX}
            autoFocus
            aria-label="Your vibe"
            style={st.input}
            data-testid="vibe-custom-input"
          />
          <p style={{ ...st.muted, margin: 0, textAlign: "right" }} data-testid="vibe-custom-count">{`${[...text].length}/${CUSTOM_VIBE_MAX}`}</p>
        </>
      ) : null}
      {heading ? null : (
        <>
          <p style={st.forLabel}>For</p>
          <div role="radiogroup" style={st.radioRow}>
            {VIBE_HOURS.map((h) => (
              <Radio key={h} on={hours === h} label={`${h} hours`} onClick={() => setHours(h)} testId={`vibe-hours-${h}`} />
            ))}
          </div>
        </>
      )}
      <p style={st.status}>{heading ? "Lasts 1 hour. Next, pick the place." : replacing ? `Ends by itself. Replaces “${replacing}”.` : "Ends by itself. You can change or remove it anytime."}</p>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 40 }}>
        <button type="button" style={st.quiet} onClick={onCancel} data-testid="vibe-cancel">
          Cancel
        </button>
        <button
          type="button"
          style={{ ...st.link, fontSize: 16, alignSelf: "center", ...(!ready || busy ? { color: C.muted, cursor: "default" } : null) }}
          disabled={!ready || busy}
          onClick={() => (heading ? onOnTheWay() : onSet({ kind, hours, ...(kind === "custom" ? { text: clean } : {}) }))}
          data-testid="vibe-set"
        >
          {kind === "hungry" || heading ? "Next ›" : "Set ›"}
        </button>
      </div>
    </div>
  );
}

/** Today · Tomorrow · Sat …: plain words, the picked day underlined (no pills). */
function DayStrip({ days, now, value, onChange, testPrefix }) {
  return (
    <div style={st.dayRow}>
      {days.map((d, i) => (
        <button
          key={d}
          type="button"
          aria-pressed={i === value}
          onClick={() => onChange(i)}
          style={{ ...st.day, ...(i === value ? st.dayOn : null) }}
          data-testid={`${testPrefix}-${i}`}
        >
          {dayLabel(d, now)}
        </button>
      ))}
    </div>
  );
}

const st = {
  card: { background: C.background, borderRadius: 12, border: `1px solid ${C.border}`, padding: 16, display: "flex", flexDirection: "column", gap: 8, boxSizing: "border-box" },
  eyebrow: { margin: 0, fontSize: 12, lineHeight: "16px", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: C.accent },
  title: { margin: "2px 0 0", fontSize: 16, fontWeight: 700, color: C.text },
  status: { margin: 0, fontSize: 14, color: C.muted },
  muted: { fontSize: 13, color: C.muted },
  body: { margin: 0, fontSize: 15, lineHeight: "21px", color: C.text },
  row: { display: "flex", alignItems: "center", gap: 8, minHeight: 36 },
  rowText: { flex: 1, minWidth: 0, fontSize: 16, fontWeight: 700 },
  until: { display: "block", fontSize: 13, color: C.muted },
  radioRow: { display: "flex", flexWrap: "wrap", columnGap: 16 },
  radioOption: { display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: 0, border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit" },
  radio: { width: 20, height: 20, borderRadius: "50%", border: `2px solid ${C.muted}`, display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", flexShrink: 0 },
  radioOn: { borderColor: C.accent },
  radioDot: { width: 10, height: 10, borderRadius: "50%", background: C.accent },
  choices: { borderTop: `1px solid ${C.border}`, paddingTop: 4 },
  choice: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    minHeight: 44,
    padding: 0,
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },
  panel: { padding: "4px 0 8px 12px", borderLeft: `2px solid ${C.border}`, marginBottom: 4 },
  panelTitle: { margin: "4px 0", fontSize: 17, fontWeight: 700, color: C.text },
  forLabel: { margin: "4px 0", fontSize: 13, fontWeight: 700, color: C.muted },
  dayRow: { display: "flex", flexWrap: "wrap", columnGap: 16, rowGap: 4, paddingBottom: 4 },
  day: { minHeight: 36, padding: 0, border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 600, color: C.muted },
  dayOn: { color: C.text, fontWeight: 700, textDecoration: "underline" },
  link: { alignSelf: "flex-start", border: "none", background: "transparent", padding: 0, fontSize: 14, fontWeight: 700, color: C.accent, cursor: "pointer", fontFamily: "inherit", textAlign: "left" },
  quiet: { border: "none", background: "transparent", padding: "6px 0", fontSize: 14, fontWeight: 600, color: C.muted, cursor: "pointer", fontFamily: "inherit" },
  error: { margin: 0, fontSize: 14, color: C.danger },
  input: { width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", fontSize: 16, fontFamily: "inherit", color: C.text, border: `1px solid ${C.border}`, borderRadius: 8, margin: "6px 0" },
  match: { display: "block", width: "100%", minHeight: 40, padding: 0, border: "none", borderTop: `1px solid ${C.border}`, background: "transparent", cursor: "pointer", fontFamily: "inherit", fontSize: 16, color: C.text, textAlign: "left" },
  who: { display: "flex", alignItems: "center", gap: 8, minHeight: 36, padding: "8px 0 0", border: "none", borderTop: `1px solid ${C.border}`, background: "transparent", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 600 },
};
