/**
 * Report a Deal sheet (plan 78, Andre 2026-11-28 mockups; web follows the app's report-deal screen).
 * Its own Post screen, not the general one:
 *   1 Record Deal: what to show, talk about the deal (2026-12-04: clips keep their sound), no music or
 *     other copyrighted audio in the background, "Record up to 20 seconds" (25 s hard limit), Upload or
 *     the red Record button.
 *   2 Tag Details: Restaurant (required; listed or typed, like Invite to Eat), Dish (optional), Deal Price,
 *     Deal Type, Valid Until, Deal Details, then Post Deal.
 * Informational use only. The clip posts like any diner clip (postFeedAteVideo, unchanged); the report is
 * attached afterwards and never fails the post. 2026-12-04 (Andre): report clips play with sound so diners
 * can talk about the deal; the copyright reminder stays on both steps.
 * Video Upload System Protection Contract: approved by Andre 2026-11-28 and again 2026-12-04 (audio).
 */
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { readDetectedLocation } from "../../../lib/discoveryLocationPersistence.js";
import { asDishPlace, asRestaurantPlace, dishLabel, restaurantLabel, searchReportPlaces } from "../../../lib/foodActivityApi.js";
import { normalizeNativeVideoFile } from "../../../lib/nativeVideoCapture.js";
import { unlistedRestaurantPlace } from "../../../lib/unlistedPlace.js";
import { notifyFeedVideoPosted, postFeedAteVideo } from "../../../lib/feedVideoCompose.js";
import { defaultWhatIAteMealPeriod } from "../../../lib/whatIAteTodayMealPeriod.js";
import { sendDealReport } from "../../../lib/dealReportsApi.js";
import { DOODLE_BG, POST_COLORS } from "../../../lib/postArtTheme.js";
import {
  checkDealPrice,
  clipTooLong,
  DEAL_TYPES,
  dayFromToday,
  MAX_DEAL_DETAILS,
  MAX_VALID_DAYS,
  REPORT_DEAL_SHOWN_SECONDS,
  REPORT_DEAL_TOO_LONG,
  validUntilLabel,
} from "../../../lib/reportDealForm.js";
import { Burst, VideoCam } from "./postArt.jsx";
import DealIcon from "../../icons/DealIcon.jsx";

const TYPEAHEAD_MS = 220;
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const clean = (v, max) => String(v || "").trim().replace(/\s+/g, " ").slice(0, max);

/** The clip's length in seconds from the browser, or null when it can't tell. */
function readVideoSeconds(file) {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return resolve(null);
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    const done = (s) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(s) ? s : null);
    };
    const timer = setTimeout(() => done(null), 4000);
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      clearTimeout(timer);
      done(v.duration);
    };
    v.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    v.src = url;
  });
}

function market() {
  if (typeof window === "undefined") return { city: "Los Angeles", state: "CA" };
  const d = readDetectedLocation(window.localStorage);
  const city = String(d?.city || "").trim();
  const state = String(d?.state || "").trim().toUpperCase().slice(0, 2);
  return city && state ? { city, state } : { city: "Los Angeles", state: "CA" };
}

export default function ReportDealSheet({ open, onClose }) {
  const { isAuthenticated } = useConsumer();
  const recordId = useId();
  const uploadId = useId();
  const [step, setStep] = useState("record");
  const [file, setFile] = useState(null);
  const [seconds, setSeconds] = useState(null);
  const [error, setError] = useState("");
  const [placeText, setPlaceText] = useState("");
  const [placeHits, setPlaceHits] = useState([]);
  const [place, setPlace] = useState(null);
  const [dishText, setDishText] = useState("");
  const [dishHits, setDishHits] = useState([]);
  const [dish, setDish] = useState(null);
  const [priceText, setPriceText] = useState("");
  const [dealType, setDealType] = useState("");
  const [validDays, setValidDays] = useState(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [doneLine, setDoneLine] = useState("");

  useEffect(() => {
    const q = placeText.trim();
    if (!open || place || q.length < 2) return undefined;
    let alive = true;
    const { city, state } = market();
    const t = setTimeout(async () => {
      try {
        const data = await searchReportPlaces({ type: "restaurant", q, limit: 5, city, state, one_per_franchise: 1 });
        if (alive) setPlaceHits(data.results || []);
      } catch {
        if (alive) setPlaceHits([]);
      }
    }, TYPEAHEAD_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [open, placeText, place]);

  const rid = place?.restaurant_id || null;
  useEffect(() => {
    const q = dishText.trim();
    if (!open || dish || !rid || q.length < 2) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const data = await searchReportPlaces({ type: "menu_item", q, restaurant_id: rid, limit: 5 });
        if (alive) setDishHits(data.results || []);
      } catch {
        if (alive) setDishHits([]);
      }
    }, TYPEAHEAD_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [open, dishText, dish, rid]);

  if (!open || typeof document === "undefined") return null;

  async function takeFile(raw) {
    if (!raw) return;
    setError("");
    try {
      const f = await normalizeNativeVideoFile(raw);
      const s = await readVideoSeconds(f);
      if (clipTooLong(s)) {
        setError(REPORT_DEAL_TOO_LONG);
        return;
      }
      setFile(f);
      setSeconds(s);
      setStep("tag");
    } catch (err) {
      setError(String(err?.message || "Could not use that video."));
    }
  }

  const typedPlace = clean(placeText, 120);
  const postPlace =
    place ||
    (typedPlace.length >= 2
      ? (() => {
          const hit = placeHits.find((h) => same(restaurantLabel(h), typedPlace));
          return hit ? asRestaurantPlace(hit) : unlistedRestaurantPlace(typedPlace);
        })()
      : null);
  const typedDish = clean(dishText, 160);
  const postDish =
    dish ||
    (typedDish.length >= 2
      ? (() => {
          const hit = dishHits.find((h) => same(dishLabel(h), typedDish));
          return hit ? asDishPlace(hit) : { menu_item_id: null, item_name: typedDish };
        })()
      : null);
  const price = checkDealPrice(priceText);
  const canPost = Boolean(file) && Boolean(postPlace) && !price.error && !busy;

  async function post() {
    if (!canPost) return;
    setBusy(true);
    setProgress(0);
    setError("");
    let entryId = null;
    try {
      const listed = Boolean(postPlace.restaurant_id);
      const dishName = dishLabel(postDish) || "";
      const entry = await postFeedAteVideo({
        file,
        text: "",
        mealPeriod: defaultWhatIAteMealPeriod(),
        whereType: listed ? "restaurant" : "other",
        restaurant: postPlace,
        dish: listed && postDish?.menu_item_id ? postDish : null,
        items: [
          {
            food_name: dishName || restaurantLabel(postPlace),
            menu_item_id: listed ? postDish?.menu_item_id || null : null,
            restaurant_id: postPlace.restaurant_id || null,
          },
        ],
        onUploadProgress: (p) => {
          const pct = Number(p?.percent);
          if (Number.isFinite(pct)) setProgress(Math.max(0, Math.min(100, Math.round(pct))));
        },
      });
      entryId = Number(entry?.id);
      notifyFeedVideoPosted();
    } catch (err) {
      setBusy(false);
      setProgress(null);
      setError(String(err?.message || "Unable to post the clip."));
      return;
    }
    const line = Number.isInteger(entryId) && entryId > 0
      ? await sendDealReport({
          clipId: entryId,
          place: postPlace,
          food: postDish ? (postDish.menu_item_id ? { kind: "dish", dish: postDish, label: dishLabel(postDish) } : { kind: "typed", label: dishLabel(postDish) }) : null,
          description: details,
          priceCents: price.priceCents,
          dealType: dealType || null,
          endsOn: validDays == null ? null : dayFromToday(validDays),
        })
      : "Your clip posted, but the deal report didn't go through. Try again later.";
    setBusy(false);
    setProgress(null);
    setDoneLine(line === "Your deal report is in Deals." ? "Thanks! Your deal report is in Deals." : line);
    setStep("done");
  }

  const header = (
    <div style={styles.head}>
      <div style={styles.side}>
        {step === "tag" && !busy ? (
          <button type="button" style={styles.round} aria-label="Pick a different clip" onClick={() => setStep("record")} data-testid="report-deal-back">
            ‹
          </button>
        ) : null}
      </div>
      <div style={styles.logo}>Menuply</div>
      <div style={{ ...styles.side, textAlign: "right" }}>
        {busy ? null : (
          <button type="button" style={styles.round} aria-label="Close" onClick={onClose} data-testid="report-deal-close">
            ✕
          </button>
        )}
      </div>
    </div>
  );

  let body;
  if (!isAuthenticated) {
    body = (
      <div style={styles.center} data-testid="report-deal-sign-in">
        <p style={styles.lead}>Sign in to report a deal.</p>
      </div>
    );
  } else if (step === "done") {
    body = (
      <div style={styles.center} data-testid="report-deal-done">
        <DealIcon size={48} />
        <p style={styles.lead} data-testid="report-deal-done-line">
          {doneLine}
        </p>
        <p style={styles.small}>It shows as &quot;User Reported&quot; for 14 days, subject to restaurant confirmation.</p>
        <button type="button" style={styles.darkBtn} onClick={onClose} data-testid="report-deal-done-button">
          Done
        </button>
      </div>
    );
  } else if (step === "record" || !file) {
    body = (
      <div data-testid="report-deal-record">
        <div style={styles.titleRow}>
          <DealIcon size={34} />
          <h2 style={styles.title}>Report a Deal</h2>
        </div>
        <p style={styles.lead}>Found a great food deal? Share it!</p>
        <p style={styles.sub}>Record or upload a short clip showing a restaurant special, discounted item, or limited-time offer.</p>
        <label htmlFor={recordId} style={styles.frame} data-testid="report-deal-frame">
          <span style={styles.camArt} aria-hidden>
            <Burst width={110} />
            <VideoCam size={80} />
          </span>
          <span style={styles.band} data-testid="report-deal-seconds">
            📷 Record up to <strong style={styles.bandStrong}>{REPORT_DEAL_SHOWN_SECONDS} seconds.</strong>
          </span>
          <span style={styles.tips}>
            <Tip emoji="🍜" text="Show the food or special" />
            <Tip emoji="🎙️" text="Talk about it: say the deal price" />
            <Tip emoji="📅" text="Mention any limits or end date (if known)" />
          </span>
          {/* Andre 2026-12-04: diners can talk about the deal; still no copyrighted audio in the background. */}
          <span style={styles.note} data-testid="report-deal-no-music">
            🎵 Your voice is welcome. Please don&apos;t record music or other copyrighted audio in the background.
          </span>
          <span style={styles.note}>
            ⓘ Your deal will be labeled <strong style={styles.noteStrong}>&quot;User Reported.&quot;</strong>
          </span>
        </label>
        {error ? (
          <p style={styles.error} role="alert" data-testid="report-deal-error">
            {error}
          </p>
        ) : null}
        <div style={styles.captureRow}>
          <div style={styles.captureSide}>
            <label htmlFor={uploadId} style={styles.galleryBtn} aria-label="Upload a clip" data-testid="report-deal-library">
              🖼️
            </label>
          </div>
          <label htmlFor={recordId} style={styles.recordRing} aria-label="Record" data-testid="report-deal-record-button">
            <span style={styles.recordInner}>
              <VideoCam size={40} color="#ffffff" />
            </span>
          </label>
          <div style={styles.captureSide} />
        </div>
        <input
          id={uploadId}
          type="file"
          accept="video/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void takeFile(f);
          }}
          data-testid="report-deal-upload-input"
        />
        <input
          id={recordId}
          type="file"
          accept="video/*"
          capture="environment"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void takeFile(f);
          }}
          data-testid="report-deal-record-input"
        />
      </div>
    );
  } else {
    body = (
      <div data-testid="report-deal-tag">
        <div style={styles.steps} aria-label="Step 2 of 2: Tag Details">
          <span style={styles.step}>
            <span style={styles.stepDot}>✓</span>Record Deal
          </span>
          <span style={styles.stepLine} />
          <span style={{ ...styles.step, fontWeight: 800 }}>
            <span style={{ ...styles.stepDot, boxShadow: "0 0 0 3px #bfe8c4" }}>2</span>Tag Details
          </span>
        </div>
        <div style={styles.titleRow}>
          <DealIcon size={30} />
          <h2 style={styles.title}>Tag Your Deal</h2>
        </div>
        <p style={styles.sub}>Help others find it by adding the restaurant and dish.</p>

        <label style={styles.label} htmlFor="report-deal-place">
          Restaurant <span style={{ color: POST_COLORS.record }}>*</span>
        </label>
        {place ? (
          <Chosen text={restaurantLabel(place)} onClear={() => setPlace(null)} testId="report-deal-place-chosen" />
        ) : (
          <>
            <div style={styles.field}>
              <span aria-hidden>🔍</span>
              <input
                id="report-deal-place"
                value={placeText}
                onChange={(e) => setPlaceText(e.target.value)}
                placeholder="Search for a restaurant"
                style={styles.input}
                autoComplete="off"
                data-testid="report-deal-place"
              />
            </div>
            {placeHits.length || typedPlace.length >= 2 ? (
              <div style={styles.suggest}>
                {placeHits.map((h) => (
                  <button
                    key={h.restaurant_id}
                    type="button"
                    style={styles.suggestRow}
                    onClick={() => {
                      setPlace(asRestaurantPlace(h));
                      setPlaceText("");
                      setPlaceHits([]);
                      setDish(null);
                    }}
                    data-testid={`report-deal-place-${h.restaurant_id}`}
                  >
                    {restaurantLabel(h)}
                    {h.city ? <span style={styles.muted}>{` · ${h.city}${h.state ? `, ${h.state}` : ""}`}</span> : null}
                  </button>
                ))}
                {typedPlace.length >= 2 && !placeHits.some((h) => same(restaurantLabel(h), typedPlace)) ? (
                  <button
                    type="button"
                    style={styles.suggestRow}
                    onClick={() => {
                      setPlace(unlistedRestaurantPlace(typedPlace));
                      setPlaceText("");
                      setPlaceHits([]);
                    }}
                    data-testid="report-deal-place-typed"
                  >
                    Use “{typedPlace}” <span style={styles.muted}>(not on Menuply yet)</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        )}

        <label style={styles.label} htmlFor="report-deal-dish">
          Dish (or Item)
        </label>
        {dish ? (
          <Chosen text={dishLabel(dish)} onClear={() => setDish(null)} testId="report-deal-dish-chosen" />
        ) : (
          <>
            <div style={styles.field}>
              <span aria-hidden>🔍</span>
              <input
                id="report-deal-dish"
                value={dishText}
                onChange={(e) => setDishText(e.target.value)}
                placeholder="Search or type a dish"
                style={styles.input}
                autoComplete="off"
                data-testid="report-deal-dish"
              />
            </div>
            {dishHits.length ? (
              <div style={styles.suggest}>
                {dishHits.map((h) => {
                  const d = asDishPlace(h);
                  if (!d) return null;
                  return (
                    <button
                      key={d.menu_item_id}
                      type="button"
                      style={styles.suggestRow}
                      onClick={() => {
                        setDish(d);
                        setDishText("");
                        setDishHits([]);
                      }}
                      data-testid={`report-deal-dish-${d.menu_item_id}`}
                    >
                      {dishLabel(d)}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </>
        )}

        <div style={styles.pair}>
          <div style={styles.half}>
            <label style={styles.label} htmlFor="report-deal-price">
              Deal Price
            </label>
            <div style={styles.field}>
              <span style={styles.prefix}>$</span>
              <input
                id="report-deal-price"
                inputMode="decimal"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder="e.g., 9.99"
                style={styles.input}
                data-testid="report-deal-price"
              />
            </div>
          </div>
          <div style={styles.half}>
            <label style={styles.label} htmlFor="report-deal-type">
              Deal Type
            </label>
            <div style={styles.field}>
              <select
                id="report-deal-type"
                value={dealType}
                onChange={(e) => setDealType(e.target.value)}
                style={{ ...styles.input, background: "transparent", border: "none" }}
                data-testid="report-deal-type"
              >
                <option value="">Pick one</option>
                {DEAL_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div style={styles.pair}>
          <div style={styles.half}>
            <span style={styles.label}>
              Valid Until <span style={styles.optional}>(optional)</span>
            </span>
            {/* ‹ date › like the app (no walls of pills). ‹ from Today goes back to Not sure. */}
            <div style={styles.field}>
              <button
                type="button"
                style={styles.step2}
                aria-label="Earlier"
                disabled={validDays == null}
                onClick={() => setValidDays((d) => (d == null || d === 0 ? null : d - 1))}
                data-testid="report-deal-valid-prev"
              >
                ‹
              </button>
              <span style={{ ...styles.input, textAlign: "center", color: validDays == null ? POST_COLORS.muted : POST_COLORS.ink }} data-testid="report-deal-valid">
                {validUntilLabel(validDays)}
              </span>
              <button
                type="button"
                style={styles.step2}
                aria-label="Later"
                disabled={validDays === MAX_VALID_DAYS}
                onClick={() => setValidDays((d) => (d == null ? 0 : Math.min(MAX_VALID_DAYS, d + 1)))}
                data-testid="report-deal-valid-next"
              >
                ›
              </button>
            </div>
          </div>
          <div style={styles.half}>
            <label style={styles.label} htmlFor="report-deal-details">
              Deal Details <span style={styles.optional}>(optional)</span>
            </label>
            <div style={styles.field}>
              <input
                id="report-deal-details"
                value={details}
                maxLength={MAX_DEAL_DETAILS}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="e.g., student special"
                style={styles.input}
                data-testid="report-deal-details"
              />
            </div>
          </div>
        </div>

        <div style={styles.preview}>
          <span style={styles.previewIcon} aria-hidden>
            <VideoCam size={36} />
            {seconds != null ? <span style={styles.small}>{Math.round(seconds)} s</span> : null}
          </span>
          <span style={{ flex: 1 }}>
            <span style={styles.reportedTag}>User Reported Deal</span>
            <span style={{ ...styles.small, display: "block", marginTop: 4 }}>
              <strong>Your clip will be posted under Deals</strong> with its sound, and shown with the restaurant, dish, and deal price.
            </span>
            <span style={{ ...styles.small, display: "block", marginTop: 4 }} data-testid="report-deal-post-no-music">
              🎵 Please make sure there&apos;s no music or other copyrighted audio in the background.
            </span>
          </span>
        </div>

        {error ? (
          <p style={styles.error} role="alert" data-testid="report-deal-error">
            {error}
          </p>
        ) : null}
        {price.error && priceText ? <p style={styles.error}>{price.error}</p> : null}
        <div style={{ textAlign: "center" }}>
          <button
            type="button"
            disabled={!canPost}
            onClick={() => void post()}
            style={{ ...styles.postBtn, ...(canPost ? null : { opacity: 0.5, cursor: "default" }) }}
            data-testid="report-deal-post"
          >
            {busy ? `Posting… ${progress ?? 0}%` : "Post Deal"}
          </button>
        </div>
        {!postPlace ? <p style={styles.hint}>Add the restaurant to post.</p> : null}
      </div>
    );
  }

  return createPortal(
    <div style={styles.backdrop} role="dialog" aria-modal="true" aria-label="Report a Deal" data-testid="report-deal-sheet">
      <div style={styles.card}>
        {header}
        {body}
      </div>
    </div>,
    document.body
  );
}

function Tip({ emoji, text }) {
  return (
    <span style={styles.tip}>
      <span style={{ fontSize: 22 }} aria-hidden>
        {emoji}
      </span>
      <span style={styles.tipText}>{text}</span>
    </span>
  );
}

function Chosen({ text, onClear, testId }) {
  return (
    <div style={styles.field} data-testid={testId}>
      <span style={{ ...styles.input, fontWeight: 800 }}>{text}</span>
      <button type="button" style={styles.step2} aria-label={`Change ${text}`} onClick={onClear}>
        ✕
      </button>
    </div>
  );
}

const styles = {
  backdrop: {
    position: "fixed",
    inset: 0,
    zIndex: 1200,
    background: `${DOODLE_BG}, #f5f7f2`,
    overflowY: "auto",
    display: "flex",
    justifyContent: "center",
    padding: "16px",
    boxSizing: "border-box",
  },
  card: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "flex-start",
    background: POST_COLORS.card,
    border: `6px solid ${POST_COLORS.cardEdge}`,
    borderRadius: 32,
    padding: "14px 16px 20px",
    boxSizing: "border-box",
    color: POST_COLORS.ink,
    fontFamily: "inherit",
  },
  head: { display: "flex", alignItems: "center" },
  side: { width: 44 },
  logo: { flex: 1, textAlign: "center", fontSize: 24, fontWeight: 900, color: POST_COLORS.logoInk },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    border: "none",
    background: "#fff",
    boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
    fontSize: 18,
    cursor: "pointer",
    color: POST_COLORS.ink,
  },
  center: { display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "24px 8px", textAlign: "center" },
  titleRow: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 6 },
  title: { margin: 0, fontSize: 28, fontWeight: 900, color: POST_COLORS.logoInk },
  lead: { margin: "6px 0 0", fontSize: 17, fontWeight: 700, textAlign: "center" },
  sub: { margin: "4px 0 0", fontSize: 15, textAlign: "center" },
  small: { fontSize: 13 },
  muted: { color: POST_COLORS.muted },
  frame: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    padding: 16,
    border: `2.5px dashed ${POST_COLORS.logoInk}`,
    borderRadius: 16,
    cursor: "pointer",
  },
  camArt: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 },
  band: { background: "#fbe9a6", borderRadius: 10, padding: "8px 16px", fontSize: 16 },
  bandStrong: { fontWeight: 800, color: POST_COLORS.logoInk },
  tips: { display: "flex", gap: 8, alignSelf: "stretch" },
  tip: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 },
  tipText: { fontSize: 13, fontWeight: 600, textAlign: "center" },
  note: { alignSelf: "stretch", background: "#dff1d2", borderRadius: 10, padding: "6px 12px", fontSize: 13 },
  noteStrong: { fontWeight: 800, color: POST_COLORS.logoInk },
  captureRow: { display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 12 },
  captureSide: { flex: 1, display: "flex", justifyContent: "center" },
  galleryBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    background: "#fff",
    boxShadow: "0 3px 6px rgba(0,0,0,0.1)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 26,
    cursor: "pointer",
  },
  recordRing: {
    width: 94,
    height: 94,
    borderRadius: 47,
    border: `3px solid ${POST_COLORS.logoInk}`,
    background: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxSizing: "border-box",
  },
  recordInner: { width: 80, height: 80, borderRadius: 40, background: POST_COLORS.record, display: "flex", alignItems: "center", justifyContent: "center" },
  steps: { display: "flex", alignItems: "flex-start", justifyContent: "center", gap: 6, marginTop: 6 },
  step: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: 100, fontSize: 13 },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    background: POST_COLORS.camGreen,
    color: "#fff",
    fontWeight: 800,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  stepLine: { height: 3, width: 60, background: POST_COLORS.camGreen, marginTop: 13 },
  label: { display: "block", fontSize: 15, fontWeight: 800, marginTop: 10 },
  optional: { fontWeight: 400 },
  field: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "#fff",
    border: "1px solid #e1e6e1",
    borderRadius: 10,
    padding: "0 12px",
    minHeight: 46,
    marginTop: 4,
    boxSizing: "border-box",
  },
  input: { flex: 1, minWidth: 0, border: "none", outline: "none", fontSize: 16, padding: "10px 0", background: "transparent", color: POST_COLORS.ink, fontFamily: "inherit" },
  prefix: { fontSize: 18, fontWeight: 800, color: POST_COLORS.camGreen },
  step2: { border: "none", background: "transparent", fontSize: 20, cursor: "pointer", color: POST_COLORS.ink, padding: "0 4px" },
  suggest: { background: "#fff", border: "1px solid #e1e6e1", borderRadius: 10, marginTop: 4, overflow: "hidden" },
  suggestRow: {
    display: "block",
    width: "100%",
    textAlign: "left",
    border: "none",
    borderBottom: "1px solid #eef1ee",
    background: "#fff",
    padding: "10px 12px",
    fontSize: 15,
    cursor: "pointer",
    fontFamily: "inherit",
    color: POST_COLORS.ink,
  },
  pair: { display: "flex", gap: 8, alignItems: "flex-end" },
  half: { flex: 1, minWidth: 0 },
  preview: { display: "flex", gap: 12, alignItems: "center", background: "#f3efe8", borderRadius: 10, padding: 12, marginTop: 14 },
  previewIcon: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2 },
  reportedTag: { display: "inline-block", fontSize: 13, fontWeight: 700, color: "#8a1c2b", background: "#fbdde2", borderRadius: 6, padding: "2px 8px" },
  error: { color: "#b42318", textAlign: "center", fontSize: 14, margin: "8px 0 0" },
  hint: { color: POST_COLORS.muted, textAlign: "center", fontSize: 13, margin: "6px 0 0" },
  // Not full width, not a pill (Andre's rules): a rounded rectangle.
  postBtn: {
    marginTop: 14,
    background: POST_COLORS.camGreen,
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "12px 44px",
    fontSize: 18,
    fontWeight: 800,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  darkBtn: { background: POST_COLORS.ink, color: "#fff", border: "none", borderRadius: 10, padding: "10px 32px", fontSize: 16, fontWeight: 700, cursor: "pointer" },
};
