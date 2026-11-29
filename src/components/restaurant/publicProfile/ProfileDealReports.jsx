/**
 * Restaurant profile: "Reported by diners" (plan 78, Andre 2026-11-28: "make sure these reports show on
 * restaurant profile page"). Sits under the restaurant's own deals (the Today at card). Claimed or not.
 * Informational use only: a report is never a deal, never charged. Each row says "User Reported" and
 * "Subject to restaurant confirmation", or "Confirmed by restaurant" once the restaurant edited it.
 * Clips play without sound (Andre 2026-11-28). Empty → hidden.
 * GET /deals/reports?restaurant_id= (showing reports only; the restaurant can edit or remove them).
 */
import { useEffect, useState } from "react";
import { apiGet } from "../../../lib/api.js";
import { resolveConsumerMediaUrl } from "../../../lib/consumerApi.js";
import { reportTermsLine } from "../../../lib/reportDealForm.js";
import { reportedOnLine } from "../../../lib/dealReportOwnerEdit.js";
import {
  PROFILE_INK,
  PROFILE_MUTED,
  profileCardBorderVar,
  profileReadableSurfaceStyle,
} from "./profilePrimitives.jsx";

function MutedClip({ src, poster, onClose }) {
  return (
    <div
      role="dialog"
      aria-label="Deal report clip"
      data-testid="profile-deal-report-player"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <video
        src={src}
        poster={poster || undefined}
        autoPlay
        muted
        playsInline
        controls
        // Deal report clips post without sound: keep it muted even if the viewer taps the speaker.
        onVolumeChange={(e) => {
          if (!e.currentTarget.muted) e.currentTarget.muted = true;
        }}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 12, background: "#000" }}
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          width: 40,
          height: 40,
          borderRadius: 20,
          border: 0,
          background: "rgba(255,255,255,0.9)",
          fontSize: 20,
          cursor: "pointer",
        }}
      >
        ×
      </button>
    </div>
  );
}

export default function ProfileDealReports({ restaurantId, isMobile = false }) {
  const [reports, setReports] = useState([]);
  const [playing, setPlaying] = useState(null);

  useEffect(() => {
    if (!restaurantId) return undefined;
    let cancelled = false;
    apiGet(`/deals/reports?restaurant_id=${encodeURIComponent(String(restaurantId))}`)
      .then((data) => {
        if (!cancelled) setReports(Array.isArray(data?.deal_reports) ? data.deal_reports : []);
      })
      .catch(() => {
        if (!cancelled) setReports([]);
      });
    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  const rows = reports.filter((r) => r?.video_url);
  if (!rows.length) return null;

  return (
    <section
      data-testid="profile-deal-reports"
      data-profile-surface="card"
      aria-label="Reported by diners"
      style={profileReadableSurfaceStyle({ marginBottom: isMobile ? 20 : 28 })}
    >
      <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.4, color: PROFILE_INK, marginBottom: 12 }}>
        Reported by diners
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {rows.slice(0, 6).map((r) => {
          const terms = reportTermsLine(r);
          const poster = r.photo_url ? resolveConsumerMediaUrl(r.photo_url) : null;
          return (
            <button
              key={r.deal_report_id}
              type="button"
              data-testid={`profile-deal-report-${r.deal_report_id}`}
              onClick={() => setPlaying({ src: resolveConsumerMediaUrl(r.video_url), poster })}
              style={{
                display: "flex",
                gap: 12,
                alignItems: "center",
                textAlign: "left",
                padding: 10,
                borderRadius: 12,
                border: `1px solid ${profileCardBorderVar}`,
                background: "#fff",
                cursor: "pointer",
                font: "inherit",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  position: "relative",
                  flex: "0 0 auto",
                  width: 56,
                  height: 72,
                  borderRadius: 8,
                  overflow: "hidden",
                  background: "#111",
                }}
              >
                {poster ? (
                  <img src={poster} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <video
                    src={`${resolveConsumerMediaUrl(r.video_url)}#t=0.5`}
                    muted
                    playsInline
                    preload="metadata"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                )}
                <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 20 }}>
                  ▶
                </span>
              </span>
              <span style={{ minWidth: 0, display: "grid", gap: 2 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: PROFILE_INK }}>
                  {r.dish_name || r.description || "Deal"}
                </span>
                {terms ? (
                  <span data-testid="profile-deal-report-terms" style={{ fontSize: 13, fontWeight: 700, color: PROFILE_INK }}>
                    {terms}
                  </span>
                ) : null}
                {r.dish_name && r.description ? (
                  <span style={{ fontSize: 13, color: PROFILE_MUTED }}>{r.description}</span>
                ) : null}
                <span data-testid="profile-deal-report-label" style={{ fontSize: 12, color: PROFILE_MUTED }}>
                  {[r.label || "User Reported", r.disclaimer || "Subject to restaurant confirmation", reportedOnLine(r.reported_at)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {playing ? <MutedClip src={playing.src} poster={playing.poster} onClose={() => setPlaying(null)} /> : null}
    </section>
  );
}
