/**
 * One Connection — same diner hub layout as My Menuply.
 * Read-only. Hidden sections follow that diner's visibility choices.
 * Route: /account/connections/:peerId
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PeerPlansSection } from "./myMenuply/SocialPlanSharing.jsx";
import StickyPageHeader from "../../components/StickyPageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import { useConsumer } from "../../context/ConsumerContext.jsx";
import { MY_MENUPLY_PROFILE_PATH } from "../../lib/myMenuplyRoutes.js";
import EatingHubSection from "./myMenuply/EatingHubSection.jsx";
import InviteMeOutFlow from "./myMenuply/InviteMeOutFlow.jsx";
import MmtDetailSheet from "./myMenuply/MmtDetailSheet.jsx";
import {
  buildEatingDayMarkersFromCalendar,
  compareYmd,
  eatingHistoryStart,
  planYmd,
} from "./myMenuply/eatingHubUtils.js";
import * as s from "./myMenuply/myMenuplyStyles.js";
import DinerIdentityHero from "./myMenuply/DinerIdentityHero.jsx";
import { DiningCrewHubCard, NamedShareCard, SectionHead, isScheduledEatingPlan } from "./myMenuply/myMenuplyBits.jsx";
import SectionHeader, { PROFILE_SECTION_HEADERS } from "./myMenuply/SectionHeader.jsx";
import { futurePlanKey, futurePlanRestaurantName, futurePlanDetailParts } from "./myMenuply/dinerHubFormat.js";
import {
  mapConnectionsEatingForHub,
  mapDiaryEntriesForHub,
  mergeEatingFeedForHub,
} from "../../lib/eatingFeedMerge.js";
import {
  listConnections,
  listConnectionsEating,
  listConnectionsPlanning,
  listDinerDiningCrews,
  listPeerWhatIAteToday,
  listPeerWhatIAteTodayCalendar,
  listPeerProfileMedia,
  listPeerWantToEat,
  listPeerDinerSocialEvents,
  requestJoinDiningCrew,
  resolveConsumerMediaUrl,
  whatIAteTodayLocalDate,
  getPublicFlashVideos,
  removeConnection,
  blockDiner,
  reportDinerAbuse,
} from "../../lib/consumerApi.js";
import { fetchUserHomemadeDishes } from "../../lib/homemadeDishApi.js";
import HomeAtHomeSection from "./myMenuply/HomeAtHomeSection.jsx";
import { formatDinerPeerLabel } from "../../lib/dinerPublicIdentity.js";
import { PublicCircleProfileLines } from "../../components/circles/PublicCircleProfile.jsx";
import { ageFromDob } from "../../lib/dinerDateOfBirth.js";
import DinerActivitySelectionLayer from "./myMenuply/DinerActivitySelectionLayer.jsx";
import MyHighlightsGrid from "./myMenuply/MyHighlightsGrid.jsx";
import { buildTopHighlights } from "./myMenuply/myMenuplyPresentation.js";
import { FlashVideosDisplay } from "./myMenuply/FlashVideosBlock.jsx";

function tokenFromHref(href) {
  const match = String(href || "").match(/what-we-doing\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

function asPlan(item) {
  return {
    token: tokenFromHref(item.href) || item.token,
    id: item.id,
    plan_date: item.plan_date,
    restaurant_id: item.restaurant_id,
    restaurant_name: item.restaurant_name,
    restaurant_slug: item.restaurant_slug,
    place_label: item.place_label,
    joinable: item.joinable,
    join_capacity: item.join_capacity,
    joiner_count: item.participant_count || item.joiner_count,
    join_me_href: item.join_me_href || (item.joinable ? item.href : null),
    title: item.title,
  };
}

export default function ConsumerConnectionPeerPage() {
  const navigate = useNavigate();
  const { peerId: peerIdParam } = useParams();
  const peerId = Number(peerIdParam);
  const { isAuthenticated, loading: authLoading, consumer, profile } = useConsumer();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connection, setConnection] = useState(null);
  const [peerConnections, setPeerConnections] = useState([]);
  const [eating, setEating] = useState([]);
  const [eatingCalendarDays, setEatingCalendarDays] = useState([]);
  const [plans, setPlans] = useState([]);
  const [joinMeHref, setJoinMeHref] = useState("");
  const [hubDate, setHubDate] = useState(() => whatIAteTodayLocalDate());
  const [hubMonth, setHubMonth] = useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedPlanKey, setSelectedPlanKey] = useState("");
  const [crews, setCrews] = useState([]);
  const [peerSocialEvents, setPeerSocialEvents] = useState([]);
  const [crewJoinBusy, setCrewJoinBusy] = useState("");
  const [peerProfileMedia, setPeerProfileMedia] = useState([]);
  const [flashVideos, setFlashVideos] = useState([]);
  const [homeDishes, setHomeDishes] = useState([]);
  const [peerWants, setPeerWants] = useState([]);
  const [viewerMayInviteMeOut, setViewerMayInviteMeOut] = useState(false);
  const [inviteMeOutOpen, setInviteMeOutOpen] = useState(false);
  const [mmtDetailId, setMmtDetailId] = useState(null);
  const [safetyBusy, setSafetyBusy] = useState(false);
  const [safetyNotice, setSafetyNotice] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("harassment");
  const [reportDetails, setReportDetails] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [connData, peerConnData, eatData, planData, diaryData, calendarData, crewData, mediaData, wantData, homeData, flashData, socialEventData] =
        await Promise.all([
        listConnections("accepted"),
        listConnections("accepted", peerId).catch(() => ({ accepted: [] })),
        listConnectionsEating(40, peerId).catch(() => ({ items: [] })),
        listConnectionsPlanning(40, peerId).catch(() => ({ items: [] })),
        listPeerWhatIAteToday(peerId, hubDate).catch(() => ({ entries: [] })),
        listPeerWhatIAteTodayCalendar(peerId, eatingHistoryStart(), whatIAteTodayLocalDate()).catch(() => ({
          days: [],
        })),
        listDinerDiningCrews(peerId).catch(() => ({ crews: [] })),
        listPeerProfileMedia(peerId).catch(() => ({ items: [] })),
        listPeerWantToEat(peerId).catch(() => ({ items: [] })),
        fetchUserHomemadeDishes(peerId).catch(() => ({ dishes: [] })),
        getPublicFlashVideos(peerId).catch(() => ({ items: [] })),
        listPeerDinerSocialEvents(peerId).catch(() => ({ events: [] })),
      ]);
      const match = (connData.accepted || []).find((c) => Number(c.peer?.id) === peerId);
      setConnection(match || null);
      const accepted = peerConnData.accepted || [];
      const ignoredPeerId = accepted.some((c) => Number(c.peer?.id) === peerId);
      setPeerConnections(
        ignoredPeerId
          ? consumer?.id
            ? [
                {
                  id: `viewer-${consumer.id}`,
                  peer: {
                    id: consumer.id,
                    display_name: profile?.display_name || "You",
                  },
                },
              ]
            : []
          : accepted
      );
      const eatItems = (eatData.items || []).filter((item) => Number(item.peer?.id) === peerId);
      const diaryItems = mapDiaryEntriesForHub(diaryData.entries || []);
      const activityItems = mapConnectionsEatingForHub(eatItems, peerId);
      const planItems = (planData.items || []).filter((item) => Number(item.peer?.id) === peerId);
      setEating(mergeEatingFeedForHub(diaryItems, activityItems).slice(0, 12));
      setEatingCalendarDays(calendarData?.days || []);
      setPlans(planItems.filter((item) => item.kind !== "join_me" && item.href).map(asPlan));
      setCrews(crewData.crews || crewData.items || []);
      setPeerSocialEvents(socialEventData?.events || []);
      setPeerProfileMedia(
        (mediaData?.items || []).filter((row) => String(row?.media_subtype || "") !== "flash_video")
      );
      setFlashVideos(flashData?.items || []);
      setHomeDishes(homeData?.dishes || []);
      setPeerWants(wantData?.items || []);
      setViewerMayInviteMeOut(Boolean(wantData?.invite_me_out?.viewer_may_invite));
      const join = planItems.find((item) => item.join_me_href)?.join_me_href || "";
      setJoinMeHref(join);
    } catch (err) {
      setError(err.message || "Unable to load Connection");
    } finally {
      setLoading(false);
    }
  }, [peerId, consumer?.id, profile?.display_name, hubDate]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate(
        `/account/login?next=${encodeURIComponent(`/account/connections/${peerIdParam || ""}`)}`,
        { replace: true }
      );
      return;
    }
    if (!authLoading && isAuthenticated) load();
  }, [authLoading, isAuthenticated, navigate, load, peerIdParam]);

  const peer = connection?.peer;
  const name = formatDinerPeerLabel(peer) || "Connection";
  const inviteHref = peer?.id
    ? `/account/what-we-doing?with=${encodeURIComponent(String(peer.id))}`
    : "/account/what-we-doing";
  void inviteHref;
  const diaryHref = peer?.id
    ? `/account/connections/${encodeURIComponent(String(peer.id))}/what-i-ate`
    : "/account/what-i-ate";
  const scheduledPlans = plans.filter(
    (plan) => compareYmd(plan.plan_date) >= 0 && isScheduledEatingPlan(plan)
  );
  const shownPlans = scheduledPlans;
  const calendarEvents = shownPlans.map((plan) => {
    const { meal } = futurePlanDetailParts(plan);
    return {
      key: futurePlanKey(plan),
      ymd: planYmd(plan.plan_date),
      label: futurePlanRestaurantName(plan),
      timeLabel: meal || null,
      plan,
    };
  });

  const dayMarkers = buildEatingDayMarkersFromCalendar(eatingCalendarDays, scheduledPlans);
  const peerHighlights = useMemo(() => {
    const pinned = (peerProfileMedia || []).filter((row) => row?.is_highlight);
    return buildTopHighlights({ profileHighlightMedia: pinned });
  }, [peerProfileMedia]);

  async function requestCrewJoin(crewId) {
    setCrewJoinBusy(String(crewId));
    setError("");
    try {
      await requestJoinDiningCrew(crewId);
      setCrews((prev) =>
        prev.map((crew) =>
          Number(crew.id) === Number(crewId) ? { ...crew, join_request_pending: true } : crew
        )
      );
    } catch (err) {
      setError(err.message || "Unable to request join");
    } finally {
      setCrewJoinBusy("");
    }
  }

  async function endConnection() {
    if (!connection?.id) return;
    const ok = window.confirm("End this connection? You can still find each other in Find Connects.");
    if (!ok) return;
    setSafetyBusy(true);
    setError("");
    try {
      await removeConnection(connection.id);
      navigate("/account?tab=social", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to end connection");
    } finally {
      setSafetyBusy(false);
    }
  }

  async function hardBlock() {
    if (!peerId) return;
    const ok = window.confirm(
      "Block this diner? Hard block hides both of you in Find Connects and rejects Connect both ways."
    );
    if (!ok) return;
    setSafetyBusy(true);
    setError("");
    try {
      await blockDiner(peerId);
      navigate("/account?tab=social", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to block");
    } finally {
      setSafetyBusy(false);
    }
  }

  async function submitAbuseReport(e) {
    e.preventDefault();
    if (!peerId) return;
    setSafetyBusy(true);
    setError("");
    try {
      await reportDinerAbuse(peerId, {
        reason: reportReason,
        details: reportDetails.trim() || undefined,
      });
      setReportOpen(false);
      setReportDetails("");
      setSafetyNotice("Report submitted to Menuply.");
    } catch (err) {
      setError(err.message || "Unable to submit report");
    } finally {
      setSafetyBusy(false);
    }
  }

  return (
    <>
      <StickyPageHeader title={name} backTo={MY_MENUPLY_PROFILE_PATH} backLabel="My Menuply" />
      <div style={s.page} data-testid="connection-peer-hub">
        {error ? <p style={s.error}>{error}</p> : null}
        {loading ? <p style={s.muted}>Loading…</p> : null}
        {!loading && !connection ? (
          <p style={s.muted}>This person is not one of your Connections.</p>
        ) : null}

        {!loading && connection ? (
          <>
            <DinerIdentityHero
              readOnly
              showRichMedia={false}
              displayName={name}
              avatarUrl={resolveConsumerMediaUrl(peer?.avatar_url || "")}
              about={peer?.diner_about || ""}
              personalContext={{
                diner_education_status: peer?.diner_education_status,
                diner_field_of_study: peer?.diner_field_of_study,
                diner_occupation: peer?.diner_occupation,
                diner_hometown: peer?.diner_hometown,
                diner_hobbies: peer?.diner_hobbies,
              }}
              connections={peerConnections}
              viewerUserId={consumer?.id}
              flashVideos={flashVideos}
              monthInFoodHref={
                peerId ? `/account/connections/${encodeURIComponent(String(peerId))}/month-in-food` : null
              }
              favoriteFoods={
                Array.isArray(peer?.favorite_foods) ? peer.favorite_foods : []
              }
              eduConsumer={peer}
              catchMe={peer?.catch_me || null}
              currentVibe={peer?.current_vibe || peer?.currentVibe || "not_sure_today"}
              currentVibes={peer?.current_vibe_meta?.current_vibes || null}
            />

            <DinerActivitySelectionLayer
              displayName={name}
              avatarUrl={peer?.avatar_url || null}
              ageYears={peer?.age_years ?? ageFromDob(peer?.date_of_birth) ?? null}
              locationLabel={peer?.primary_location?.public_label || null}
              schoolAffiliation={
                peer?.school_affiliation ||
                peer?.edu_institution_short ||
                (peer?.edu_verified ? peer?.edu_institution_name : null) ||
                null
              }
              wants={peerWants}
              plans={shownPlans}
              joinMeHref={joinMeHref}
              viewerMayInviteMeOut={viewerMayInviteMeOut}
              onInviteMeOut={() => setInviteMeOutOpen(true)}
            />

            {/* Social Plans Phase B (docs/15): their plans, as far as they share them with me. */}
            <PeerPlansSection peerId={peerId} name={name} />

            <section style={s.section} data-testid="peer-supporting-media">
              <FlashVideosDisplay items={flashVideos} readOnly />
              <MyHighlightsGrid cards={peerHighlights} readOnly />
            </section>

            <HomeAtHomeSection readOnly dishes={homeDishes} />

            <EatingHubSection
              readOnly
              activityDisplayName={name}
              activityAvatarUrl={peer?.avatar_url || null}
              diaryHref={diaryHref}
              joinMeHref={joinMeHref}
              hubDate={hubDate}
              onHubDateChange={setHubDate}
              hubMonth={hubMonth}
              onHubMonthChange={setHubMonth}
              calendarOpen={calendarOpen}
              onCalendarOpenChange={setCalendarOpen}
              dayMarkers={dayMarkers}
              calendarEvents={calendarEvents}
              eating={eating}
              scheduledPlans={scheduledPlans}
              shownPlans={shownPlans}
              selectedPlanKey={selectedPlanKey}
              onSelectedPlanKeyChange={setSelectedPlanKey}
              wants={peerWants}
              viewerMayInviteMeOut={viewerMayInviteMeOut}
              onInviteMeOut={() => setInviteMeOutOpen(true)}
              onViewMmt={(mmt) => setMmtDetailId(Number(mmt?.id) || null)}
            />

            <MmtDetailSheet
              open={Boolean(mmtDetailId)}
              requestId={mmtDetailId}
              viewerUserId={consumer?.id}
              onClose={() => setMmtDetailId(null)}
              onUpdated={load}
            />

            <InviteMeOutFlow
              open={inviteMeOutOpen}
              onClose={() => setInviteMeOutOpen(false)}
              peerName={name}
              wants={peerWants}
            />

            <PublicCircleProfileLines dinerId={peerId} style={{ margin: "8px 0" }} />

            <section style={s.section} data-testid="dining-crews">
              <SectionHeader
                {...PROFILE_SECTION_HEADERS.crews}
                count={crews.length}
                testId="crews-section-header"
              />
              {crews.length === 0 ? (
                <p style={s.muted}>No circles to show.</p>
              ) : (
                crews.slice(0, 8).map((crew) => {
                  const isMember = Boolean(crew.viewer_role);
                  const canRequest =
                    crew.visibility === "public" && !isMember && !crew.is_full;
                  return (
                    <DiningCrewHubCard
                      key={crew.id}
                      crew={crew}
                      href={`/account/dining-crews/${crew.id}`}
                      meta={[
                        `${crew.member_count || 0} ${crew.member_count === 1 ? "member" : "members"}`,
                        crew.visibility === "public" ? "Public" : "Private",
                        isMember ? "Member" : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      onRequestJoin={canRequest ? () => requestCrewJoin(crew.id) : undefined}
                      requestLabel={
                        crew.join_request_pending || String(crewJoinBusy) === String(crew.id)
                          ? "Request sent"
                          : "Request to join"
                      }
                      requestDisabled={
                        Boolean(crew.join_request_pending) || String(crewJoinBusy) === String(crew.id)
                      }
                    />
                  );
                })
              )}
            </section>

            <section style={s.section} data-testid="my-events">
              <SectionHeader
                {...PROFILE_SECTION_HEADERS.events}
                count={peerSocialEvents.length}
                testId="events-section-header"
              />
              {peerSocialEvents.length === 0 ? (
                <p style={s.muted}>Nothing yet.</p>
              ) : (
                peerSocialEvents.slice(0, 8).map((ev) => {
                  const joinPath = ev.invitation_token
                    ? `/join-event/${encodeURIComponent(String(ev.invitation_token))}`
                    : ev.join_me_href || ev.join_url || null;
                  const joinOpen = Boolean(ev.join_me_open) && !ev.is_past;
                  return (
                  <NamedShareCard
                    key={`peer-social-${ev.id}`}
                    name={ev.title}
                    href={joinPath || undefined}
                    meta={[
                      ev.event_date || null,
                      ev.start_time || null,
                      ev.location_label || null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    description={ev.description || null}
                    joinMeSurface="connect"
                    ended={Boolean(ev.is_past)}
                    joinClosed={!ev.is_past && !ev.join_me_open}
                    joinMeHref={joinOpen ? joinPath : null}
                  />
                  );
                })
              )}
            </section>

            <section style={s.section} data-testid="connection-safety">
              <SectionHead title="Connection safety" />
              {safetyNotice ? <p style={{ ...s.muted, color: "#166534" }}>{safetyNotice}</p> : null}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  style={{
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    background: "#fff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  disabled={safetyBusy}
                  onClick={endConnection}
                >
                  End connection
                </button>
                <button
                  type="button"
                  style={{
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: "1px solid #fecaca",
                    background: "#fff",
                    color: "#b91c1c",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  disabled={safetyBusy}
                  onClick={hardBlock}
                >
                  Block
                </button>
                <button
                  type="button"
                  style={{
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    background: "#fff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  disabled={safetyBusy}
                  onClick={() => setReportOpen((v) => !v)}
                >
                  Report abuse
                </button>
              </div>
              {reportOpen ? (
                <form onSubmit={submitAbuseReport} style={{ marginTop: 12, display: "grid", gap: 8 }}>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    style={{ padding: 10, borderRadius: 8 }}
                  >
                    <option value="harassment">Harassment</option>
                    <option value="spam">Spam</option>
                    <option value="impersonation">Impersonation</option>
                    <option value="inappropriate">Inappropriate</option>
                    <option value="child_safety">Child safety or sexual content involving a child</option>
                    <option value="other">Other</option>
                  </select>
                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value.slice(0, 2000))}
                    rows={3}
                    placeholder="Optional details"
                    style={{ padding: 10, borderRadius: 8 }}
                  />
                  <button type="submit" disabled={safetyBusy}>
                    Submit report
                  </button>
                </form>
              ) : null}
            </section>
          </>
        ) : null}

        <p style={{ marginTop: 24 }}>
          <Link to={MY_MENUPLY_PROFILE_PATH} style={s.link}>
            Back to My Menuply
          </Link>
        </p>
      </div>
      <BottomNav />
    </>
  );
}
