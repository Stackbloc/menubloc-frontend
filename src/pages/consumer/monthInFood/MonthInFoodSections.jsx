import { useState } from "react";
import { Link } from "react-router-dom";
import ShareButton from "../../../components/share/ShareButton.jsx";
import { MY_MENUPLY_PROFILE_PATH, myMenuplyProfileHref } from "../../../lib/myMenuplyRoutes.js";
import * as s from "./monthInFoodStyles.js";

export function MonthInFoodHero({ model, onPrev, onNext, shareData = null }) {
  const collage = Array.isArray(model.heroCollage) ? model.heroCollage : [];
  const showCollage = collage.length >= 2;

  return (
    <header style={{ ...s.sectionGap }} data-testid="month-in-food-hero">
      <div style={s.monthPill}>
        <button type="button" style={s.monthNavBtn} onClick={onPrev} aria-label="Previous month">
          ‹
        </button>
        <span>{model.monthLabel}</span>
        <button type="button" style={s.monthNavBtn} onClick={onNext} aria-label="Next month">
          ›
        </button>
      </div>

      <div style={{ ...s.titleRow, marginTop: 18 }}>
        <h1 style={{ ...s.title, margin: 0 }}>
          My month in <em style={{ fontStyle: "italic", color: "var(--mif-amber, #DE9E33)" }}>food</em>.
        </h1>
        {shareData ? (
          <span data-testid="month-in-food-title-share">
            <ShareButton
              shareData={shareData}
              iconOnly
              size="compact"
              tone="ghost"
              label="Share"
              modalTitle="Share Month in Food"
              analyticsContext={{ surface: "month_in_food", path: shareData?.url || null }}
            />
          </span>
        ) : null}
      </div>

      <p style={s.tagline}>{model.tagline}</p>
      {model.subject?.display_name ? (
        <p style={s.byline}>
          Recapped by <strong style={{ color: "var(--mif-ink, #231F19)" }}>{model.subject.display_name}</strong>
        </p>
      ) : null}

      {showCollage ? (
        <div
          data-testid="month-in-food-hero-collage"
          style={{
            position: "relative",
            marginTop: 28,
            height: 280,
            maxHeight: 300,
            width: "100%",
            maxWidth: "100%",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "4%",
              top: 18,
              width: "48%",
              maxWidth: 240,
              aspectRatio: "4 / 5",
              transform: "rotate(-3.5deg)",
              background: "var(--mif-paper, #FFFDF8)",
              padding: 6,
              borderRadius: 4,
              boxShadow: "0 12px 28px rgba(35,31,25,0.16)",
              boxSizing: "border-box",
            }}
          >
            <img
              src={collage[0].url}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: 2 }}
            />
          </div>
          <div
            style={{
              position: "absolute",
              right: "2%",
              top: 8,
              width: "48%",
              maxWidth: 240,
              aspectRatio: "4 / 5",
              transform: "rotate(3deg)",
              background: "var(--mif-paper, #FFFDF8)",
              padding: 6,
              borderRadius: 4,
              boxShadow: "0 12px 28px rgba(35,31,25,0.16)",
              boxSizing: "border-box",
            }}
          >
            <img
              src={collage[1].url}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: 2 }}
            />
          </div>
          <div
            style={{
              position: "absolute",
              right: 8,
              bottom: 8,
              background: "var(--mif-forest, #16302A)",
              color: "#fff",
              borderRadius: 999,
              padding: "8px 14px",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: s.FONT_BODY,
              zIndex: 2,
            }}
            data-testid="month-in-food-meals-badge"
          >
            {model.totalMeals} {model.totalMeals === 1 ? "meal" : "meals"}
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function MonthInFoodStatsBar({ stats = [] }) {
  if (!stats.length) return null;
  return (
    <section style={{ ...s.sectionGap }} data-testid="month-in-food-stats">
      <h2 style={{ ...s.sectionTitle, marginBottom: 14 }}>By the numbers</h2>
      <div style={{ ...s.statsGrid, display: "flex", flexWrap: "wrap", gap: 1, background: "var(--mif-hairline, #DDD3BE)" }}>
        {stats.map((stat) => (
          <div
            key={stat.id}
            style={{
              ...s.statCell,
              flex: stats.length === 4 ? "1 1 40%" : "1 1 30%",
              borderRight: "none",
              borderBottom: "none",
              background: "var(--mif-paper, #FFFDF8)",
            }}
          >
            <div style={s.statValue}>{stat.value}</div>
            <div style={s.statLabel}>{stat.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const soft = { fontSize: 12, color: "var(--mif-ink-soft, #5B5548)", marginTop: 2 };
const rule = { padding: "10px 0", borderTop: "1px solid var(--mif-hairline, #DDD3BE)" };

function Avatar({ person, size = 64 }) {
  const [broken, setBroken] = useState(false);
  const frame = {
    width: size,
    height: size,
    borderRadius: "50%",
    flex: "0 0 auto",
    border: "2px solid var(--mif-paper, #FFFDF8)",
    boxSizing: "border-box",
  };
  if (person.avatar && !broken) {
    return <img src={person.avatar} alt="" onError={() => setBroken(true)} style={{ ...frame, objectFit: "cover" }} />;
  }
  return (
    <div
      aria-hidden
      style={{
        ...frame,
        background: person.color,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: s.FONT_DISPLAY,
        fontSize: Math.round(size * 0.42),
        fontWeight: 600,
      }}
    >
      {person.initial}
    </div>
  );
}

function PeopleRail({ people, detail }) {
  return (
    <div style={s.hScrollRail}>
      {people.map((p) => (
        <div key={p.key} style={{ width: 92, flex: "0 0 auto", textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
            <Avatar person={p} />
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.25 }}>{p.name}</div>
          <div style={{ ...soft, fontSize: 11 }}>{detail(p)}</div>
        </div>
      ))}
    </div>
  );
}

export function MonthInFoodPeople({ companions = [], newConnects = [] }) {
  if (!companions.length && !newConnects.length) return null;
  return (
    <section style={{ ...s.sectionGap }} data-testid="month-in-food-people">
      {companions.length ? (
        <>
          <h2 style={{ ...s.sectionTitle, marginBottom: 14 }}>People I ate with</h2>
          <PeopleRail
            people={companions}
            detail={(p) =>
              [`${p.meals} ${p.meals === 1 ? "meal" : "meals"} together`, p.newConnect ? "New Connect" : null]
                .filter(Boolean)
                .join(" · ")
            }
          />
        </>
      ) : null}
      {newConnects.length ? (
        <div data-testid="month-in-food-new-connects" style={{ marginTop: companions.length ? 20 : 0 }}>
          <h2 style={{ ...s.sectionTitle, marginBottom: 14 }}>New Connects</h2>
          <PeopleRail people={newConnects} detail={(p) => p.date} />
        </div>
      ) : null}
    </section>
  );
}

function VisitedImage({ restaurant }) {
  const [broken, setBroken] = useState(false);
  const frame = { width: 72, height: 72, borderRadius: "50%", margin: "0 auto 8px", display: "block" };
  if (restaurant.image && !broken) {
    return (
      <img
        src={restaurant.image}
        alt=""
        onError={() => setBroken(true)}
        style={{ ...frame, objectFit: "cover", background: "var(--mif-paper, #FFFDF8)" }}
      />
    );
  }
  return (
    <div
      aria-hidden
      style={{
        ...frame,
        background: restaurant.monogramColor || s.FOREST,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: s.FONT_DISPLAY,
        fontSize: 28,
        fontWeight: 600,
      }}
    >
      {restaurant.monogram || "?"}
    </div>
  );
}

export function MonthInFoodVisited({ visited = [] }) {
  if (!visited.length) return null;
  return (
    <section style={{ ...s.sectionGap }} data-testid="month-in-food-visited">
      <div style={s.sectionHead}>
        <h2 style={s.sectionTitle}>Restaurants I visited</h2>
        <Link to={MY_MENUPLY_PROFILE_PATH} style={s.viewAll}>
          See all
        </Link>
      </div>
      <div style={s.hScrollRail}>
        {visited.map((r) => (
          <div key={r.restaurant_id} style={{ width: 88, flex: "0 0 auto", textAlign: "center" }}>
            <VisitedImage restaurant={r} />
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                lineHeight: 1.25,
                color: "var(--mif-ink, #231F19)",
              }}
            >
              {r.name}
            </div>
            {r.place ? (
              <div style={{ fontSize: 11, color: "var(--mif-ink-soft, #5B5548)", marginTop: 2 }}>{r.place}</div>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

export function MonthInFoodHomeMeals({ homeMeals = [] }) {
  if (!homeMeals.length) return null;
  return (
    <section style={{ ...s.card, ...s.sectionGap }} data-testid="month-in-food-home">
      <div style={s.sectionHead}>
        <h2 style={{ ...s.sectionTitle, margin: 0 }}>@home meals</h2>
        <Link to={myMenuplyProfileHref({ compose: "ate" })} style={s.viewAll}>
          Log meal
        </Link>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {homeMeals.map((m) => {
          const meta = [m.meal_period, m.eaten_on_label || m.eaten_on].filter(Boolean).join(" · ");
          const row = (
            <div
              style={{
                display: "flex",
                gap: 12,
                alignItems: "center",
                padding: "12px 0",
                borderTop: "1px solid var(--mif-hairline, #DDD3BE)",
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{m.food_name}</div>
                {meta ? (
                  <div style={{ fontSize: 12, color: "var(--mif-ink-soft, #5B5548)", marginTop: 2 }}>{meta}</div>
                ) : null}
              </div>
            </div>
          );
          return (
            <li key={m.key}>
              {m.href ? (
                <Link to={m.href} style={{ color: "inherit", textDecoration: "none" }}>
                  {row}
                </Link>
              ) : (
                row
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MonthInFoodMood({ mood }) {
  if (!mood) return null;
  const facts = [
    mood.mostLogged ? { label: "Most logged", value: mood.mostLogged } : null,
    mood.drinkOfChoice ? { label: "Drink of choice", value: mood.drinkOfChoice } : null,
    mood.goToSpot ? { label: "Go-to spot", value: mood.goToSpot } : null,
  ].filter(Boolean);

  return (
    <section
      style={{
        ...s.card,
        ...s.sectionGap,
        background: "var(--mif-forest, #16302A)",
        color: "#fff",
        border: "none",
      }}
      data-testid="month-in-food-mood"
    >
      <div style={{ fontSize: 13, opacity: 0.8, fontWeight: 500 }}>My food mood this month</div>
      {mood.label ? (
        <div
          style={{
            fontSize: "clamp(32px, 8vw, 42px)",
            fontFamily: s.FONT_DISPLAY,
            fontStyle: "italic",
            color: "var(--mif-amber, #DE9E33)",
            margin: "8px 0 18px",
            lineHeight: 1.1,
          }}
        >
          {mood.label}
        </div>
      ) : (
        <div style={{ height: 12 }} />
      )}
      {facts.length ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 14,
            fontSize: 14,
          }}
        >
          {facts.map((f) => (
            <div key={f.label}>
              <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 2 }}>{f.label}</div>
              <div style={{ fontWeight: 600 }}>{f.value}</div>
            </div>
          ))}
        </div>
      ) : null}
      {mood.restaurantSpend ? (
        <div
          style={{
            marginTop: 16,
            paddingTop: 14,
            borderTop: "1px solid rgba(255,255,255,0.22)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: 12,
          }}
          data-testid="month-in-food-restaurant-spend"
        >
          <span style={{ fontSize: 13, opacity: 0.8 }}>Restaurant spend</span>
          <span
            style={{
              fontFamily: s.FONT_DISPLAY,
              fontSize: 22,
              fontWeight: 600,
              color: "var(--mif-amber, #DE9E33)",
            }}
          >
            {mood.restaurantSpend}
          </span>
        </div>
      ) : null}
    </section>
  );
}

const clipStyle = { width: "100%", height: "100%", objectFit: "cover", display: "block" };

function Experience({ moment }) {
  return (
    <article style={{ ...s.card, padding: 0, overflow: "hidden" }} data-testid="month-in-food-experience">
      {moment.photo ? (
        <img src={moment.photo} alt="" style={{ ...clipStyle, height: 200 }} />
      ) : moment.video ? (
        <video src={moment.video} controls playsInline preload="metadata" style={{ ...clipStyle, height: 200 }} />
      ) : null}
      <div style={{ padding: 16 }}>
        <div
          style={{
            fontFamily: s.FONT_DISPLAY,
            color: "var(--mif-clay, #B6472F)",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {moment.date}
        </div>
        <div style={{ fontWeight: 600, fontSize: 17 }}>
          {moment.href ? (
            <Link to={moment.href} style={{ color: "inherit", textDecoration: "none" }}>
              {moment.restaurant}
            </Link>
          ) : (
            moment.restaurant
          )}
        </div>
        {moment.dishes.length ? <div style={{ fontSize: 14, marginTop: 2 }}>{moment.dishes.join(" · ")}</div> : null}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
          <div style={{ display: "flex" }}>
            {moment.people.slice(0, 4).map((p, i) => (
              <div key={p.key} style={{ marginLeft: i ? -10 : 0 }}>
                <Avatar person={p} size={32} />
              </div>
            ))}
          </div>
          <div style={{ ...soft, marginTop: 0, fontSize: 13 }}>With {moment.withLabel}</div>
        </div>
      </div>
    </article>
  );
}

export function MonthInFoodMoments({ experiences = [], moments = [], overflow = 0 }) {
  if (!experiences.length && !moments.length) return null;
  return (
    <section style={{ ...s.sectionGap }} data-testid="month-in-food-moments">
      <div style={s.sectionHead}>
        <h2 style={s.sectionTitle}>Moments to remember</h2>
      </div>
      {experiences.length ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: moments.length ? 12 : 0 }}>
          {experiences.map((m) => (
            <Experience key={m.key} moment={m} />
          ))}
        </div>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
        {moments.map((m, idx) => (
          <figure key={m.key} style={{ margin: 0 }}>
            <div
              style={{
                position: "relative",
                aspectRatio: "1",
                borderRadius: 12,
                overflow: "hidden",
                background: "var(--mif-hairline, #DDD3BE)",
                border: "4px solid var(--mif-paper, #FFFDF8)",
                boxShadow: "0 6px 18px rgba(35,31,25,0.1)",
                boxSizing: "border-box",
              }}
            >
              {m.url ? (
                <img src={m.url} alt="" style={clipStyle} />
              ) : (
                <video src={m.video} controls playsInline preload="metadata" style={clipStyle} />
              )}
              {idx === moments.length - 1 && overflow > 0 ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(22,48,42,0.72)",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: s.FONT_DISPLAY,
                    fontWeight: 600,
                    fontSize: 22,
                  }}
                >
                  +{overflow}
                </div>
              ) : null}
            </div>
            {m.caption ? (
              <figcaption
                style={{
                  marginTop: 6,
                  fontSize: 12,
                  color: "var(--mif-ink-soft, #5B5548)",
                  lineHeight: 1.3,
                }}
              >
                {m.caption}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>
    </section>
  );
}

/** Plans people accepted. Nobody has confirmed the meal, so they are never counted as one. */
export function MonthInFoodPastPlans({ plans = [] }) {
  if (!plans.length) return null;
  return (
    <section style={{ ...s.card, ...s.sectionGap }} data-testid="month-in-food-past-plans">
      <h2 style={{ ...s.sectionTitle, margin: 0 }}>Plans we made</h2>
      <p style={{ ...soft, margin: "4px 0 10px" }}>Accepted plans. Not counted as meals.</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {plans.map((plan) => (
          <li key={plan.key} style={rule}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{plan.place}</div>
            <div style={soft}>
              {[plan.date, plan.withLabel ? `with ${plan.withLabel}` : null].filter(Boolean).join(" · ")}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
