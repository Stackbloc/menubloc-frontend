import { Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import MenuplyMediaPicker from "../../../components/social/MenuplyMediaPicker.jsx";
import InviteToEatButton from "../../../components/InviteToEatButton.jsx";
import { restaurantPathFromRow } from "../../../lib/canonicalUrl.js";
import EatingSocialActions from "./EatingSocialActions.jsx";
import { resolveConsumerMediaUrl } from "../../../lib/consumerApi.js";
import { resolveEatingDishVisual, resolveEatingPlanVisual } from "./eatingDishVisual.js";
import { useLongPressReveal } from "./mediaLongPressReveal.js";
import HubLongPressActions from "./HubLongPressActions.jsx";
import {
  compareMealPeriod,
  mealPeriodLabel,
  normalizeWhatIAteMealPeriod,
} from "../../../lib/whatIAteTodayMealPeriod.js";
import {
  formatEatingCaption,
  formatPlanBracketDate,
  futurePlanDetailParts,
  futurePlanRestaurantName,
  planJoinHref,
} from "./dinerHubFormat.js";
import * as s from "./myMenuplyStyles.js";
import JoinMeButton, {
  JoinMeEndedLabel,
  JOIN_ME_CARD_ENDED_OPACITY,
} from "./JoinMeButton.jsx";
import JoinMeStatusLine from "./JoinMeStatusLine.jsx";
import { socialType } from "../../../lib/socialDesignTokens.js";
import WannaGoPlateIcon from "../../../components/icons/WannaGoPlateIcon.jsx";
import DinerLink from "../../../components/social/DinerLink.jsx";

const DINING_INTENT_LABELS = {
  want_to_go: "Wish List",
  planning_to_go: "Planning to go",
  looking_for_company: "Looking for company",
};
export function restaurantHref(row) {
  return restaurantPathFromRow(row) || (row?.restaurant_id ? `/restaurants/${row.restaurant_id}` : null);
}

export function foodHref(item) {
  if (item?.menu_item_id) {
    return `/menu-items/${encodeURIComponent(String(item.menu_item_id))}`;
  }
  if (item?.menu_item_href) return item.menu_item_href;
  if (item?.diary_href) return item.diary_href;
  if (item?.kind === "what_i_ate") return "/account/what-i-ate";
  return restaurantHref(item) || "/account/what-i-ate";
}

export function SectionHead({
  title,
  to,
  testId,
  aside = null,
  kicker = null,
  subtitle = null,
  titleLeading = null,
}) {
  return (
    <div style={s.sectionHeadBlock} data-testid={testId}>
      {kicker ? <p style={s.sectionKicker}>{kicker}</p> : null}
      <div style={s.row}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={s.sectionTitleQuiet}>
            {titleLeading ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                {titleLeading}
                {to ? (
                  <Link to={to} style={s.sectionTitleLink}>
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </span>
            ) : to ? (
              <Link to={to} style={s.sectionTitleLink}>
                {title}
              </Link>
            ) : (
              title
            )}
          </h2>
          {subtitle ? <p style={s.sectionSubtitle}>{subtitle}</p> : null}
          <div style={s.sectionAccentRule} aria-hidden="true" />
        </div>
        {aside ? <div style={s.sectionHeadAside}>{aside}</div> : null}
      </div>
    </div>
  );
}

export function PhotoGrid({ items, onSelect, onPhotoPick, hideJoinMe = false, presentation = false }) {
  const ordered = useMemo(() => {
    const rows = [...(items || [])];
    rows.sort((a, b) => {
      const ta = a?.eaten_at ? new Date(a.eaten_at).getTime() : Number.POSITIVE_INFINITY;
      const tb = b?.eaten_at ? new Date(b.eaten_at).getTime() : Number.POSITIVE_INFINITY;
      const da = Number.isFinite(ta) ? ta : Number.POSITIVE_INFINITY;
      const db = Number.isFinite(tb) ? tb : Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
      return compareMealPeriod(
        normalizeWhatIAteMealPeriod(a.meal_period),
        normalizeWhatIAteMealPeriod(b.meal_period)
      );
    });
    return rows;
  }, [items]);
  const [index, setIndex] = useState(0);
  const [photoHover, setPhotoHover] = useState(false);
  const [replaceMediaOpen, setReplaceMediaOpen] = useState(false);
  const [videoBroken, setVideoBroken] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  if (!ordered.length) return null;
  const safeIndex = Math.min(index, ordered.length - 1);
  const item = ordered[safeIndex];
  const label = item.food_name || item.item_name || item.itemName || "Food";
  const place = item.restaurant_name || item.place_label || "";
  const note = String(item.comment || "").trim();
  const href = foodHref(item);
  const restHref = restaurantHref(item);
  const joinHref = hideJoinMe ? null : item.join_me_href;
  const caption = formatEatingCaption(item);
  const canPick = typeof onPhotoPick === "function";
  const visual = resolveEatingDishVisual(item);
  const hasOwnMedia = Boolean(String(item.photo_url || "").trim() || String(item.video_url || "").trim());
  const hasMedia = Boolean(visual);
  const isFallbackVisual = hasMedia && !hasOwnMedia;
  const isLogoFallback = visual?.source === "logo";
  const isPlaceholder = String(item.id || "") === "placeholder" && !item.entry_id;

  useEffect(() => {
    setVideoBroken(false);
    setVideoMuted(true);
  }, [visual?.url, item?.id, item?.entry_id]);

  function pickPhoto() {
    if (!canPick || isFallbackVisual) return;
    setReplaceMediaOpen(true);
  }

  function handlePhotoFile(file) {
    if (file) onPhotoPick(item, file);
    setReplaceMediaOpen(false);
  }

  if (isPlaceholder) return null;

  const mealBadge = item.meal_period
    ? mealPeriodLabel(normalizeWhatIAteMealPeriod(item.meal_period))
    : null;

  const mediaBlock = hasMedia ? (
    <button
      type="button"
      data-testid="eating-photo-slot"
      onClick={canPick && hasOwnMedia ? pickPhoto : undefined}
      disabled={!canPick || isFallbackVisual}
      onMouseEnter={() => setPhotoHover(true)}
      onMouseLeave={() => setPhotoHover(false)}
      onFocus={() => setPhotoHover(true)}
      onBlur={() => setPhotoHover(false)}
      style={{
        ...(presentation ? s.heroMediaWrap : s.photoButton),
        cursor: canPick && hasOwnMedia ? "pointer" : "default",
        border: 0,
        borderRadius: 0,
        boxShadow: "none",
        padding: 0,
        width: "100%",
        appearance: "none",
        font: "inherit",
        textAlign: "left",
        position: "relative",
        overflow: "hidden",
      }}
      aria-label={canPick && hasOwnMedia ? "Tap to replace photo or video" : caption}
    >
      {visual.kind === "video" ? (
        <>
          <video
            src={visual.url}
            style={s.socialVideoMedia}
            controls={!presentation}
            playsInline
            muted={presentation ? videoMuted : true}
            autoPlay={Boolean(presentation) && !videoBroken}
            loop={Boolean(presentation) && !videoBroken}
            preload="auto"
            onError={() => setVideoBroken(true)}
            onClick={(e) => {
              if (presentation && !videoBroken) {
                e.stopPropagation();
                setVideoMuted((prev) => !prev);
              }
            }}
          />
          {presentation && !videoBroken ? (
            <span style={s.socialVideoMuteBadge} aria-hidden>
              {videoMuted ? "Tap for sound" : "Sound on"}
            </span>
          ) : null}
          {videoBroken ? (
            <div style={s.videoUnavailableOverlay} data-testid="eating-video-unavailable">
              Video unavailable — tap to replace
            </div>
          ) : null}
        </>
      ) : (
        <img
          src={visual.url}
          alt=""
          style={
            isLogoFallback
              ? { ...s.photo, objectFit: "contain", background: "#fff", padding: 24 }
              : s.photo
          }
        />
      )}
      {presentation ? (
        <>
          <div style={s.heroOverlayTop}>
            {mealBadge ? <span style={s.heroBadge}>{mealBadge}</span> : <span />}
            {canPick && hasOwnMedia && photoHover ? (
              <span style={s.heroBadge}>Replace</span>
            ) : null}
          </div>
          <div style={s.heroOverlayBottom}>
            <div style={s.heroTitle}>{label}</div>
            {place ? <div style={s.heroMeta}>{place}</div> : null}
            {note ? <div style={s.heroCaption}>{note}</div> : null}
          </div>
        </>
      ) : canPick && hasOwnMedia && photoHover ? (
        <div style={s.photoHoverHint}>Tap to replace photo or video</div>
      ) : null}
    </button>
  ) : null;

  const cardShell = hasMedia && presentation ? s.heroCard : hasMedia ? s.photoCard : s.eatingRowCompact;

  return (
    <div style={s.grid} data-testid="what-im-eating-photos">
      {replaceMediaOpen ? (
        <MenuplyMediaPicker
          onFile={handlePhotoFile}
          disabled={!canPick}
          facingMode="environment"
          allowPhoto
          allowVideo
          showPreview={false}
          openOnMount
          testId="eating-photo-picker"
          ariaLabel="Add or replace eating photo or video"
        />
      ) : null}
      <article key={item.id || item.entry_id || `${label}-${safeIndex}`} style={cardShell}>
        {mediaBlock}
        {!presentation || !hasMedia ? (
          <div style={hasMedia ? s.photoLabel : undefined}>
            {!hasMedia ? (
              <div data-testid="eating-photo-caption" style={socialType.meta}>
                {caption}
              </div>
            ) : null}
            {!hasMedia && item.meal_period ? (
              <div style={socialType.meta}>
                {mealPeriodLabel(normalizeWhatIAteMealPeriod(item.meal_period))}
              </div>
            ) : null}
            {!hasMedia && place ? (
              restHref ? (
                <Link to={restHref} style={{ ...s.photoMeta, display: "block" }}>
                  {place}
                </Link>
              ) : (
                <div style={s.photoMeta}>{place}</div>
              )
            ) : null}
            {!hasMedia && note ? <div style={socialType.caption}>{note}</div> : null}
            {!presentation ? (
              <>
                <EatingSocialActions item={item} />
                {ordered.length > 1 ? (
                  <div style={s.actions}>
                    <button
                      type="button"
                      style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }}
                      onClick={() => setIndex((i) => (i === 0 ? ordered.length - 1 : i - 1))}
                      aria-label="Previous food photo"
                    >
                      Prev
                    </button>
                    <span style={s.photoMeta}>
                      {safeIndex + 1} / {ordered.length}
                    </span>
                    <button
                      type="button"
                      style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }}
                      onClick={() => setIndex((i) => (i + 1) % ordered.length)}
                      aria-label="Next food photo"
                    >
                      Next
                    </button>
                  </div>
                ) : null}
                <div style={s.actions}>
                  <Link to={href} style={s.chipBtn}>
                    View dish
                  </Link>
                  {onSelect && item.kind === "what_i_ate" ? (
                    <button
                      type="button"
                      style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }}
                      onClick={() => onSelect(item)}
                    >
                      Add details
                    </button>
                  ) : null}
                </div>
                {joinHref ? (
                  <div style={{ ...s.joinMeTitleRow, marginTop: 8 }}>
                    <span style={{ flex: 1 }} />
                    <JoinMeButton href={joinHref} testId="eating-photo-join-me" />
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
        {presentation && hasMedia ? (
          <div style={s.heroBody}>
            <EatingSocialActions item={item} />
            <div style={s.heroActions}>
              <Link to={href} style={s.textLink}>
                View dish
              </Link>
              {onSelect && item.kind === "what_i_ate" ? (
                <button type="button" style={s.textLinkBtn} onClick={() => onSelect(item)}>
                  Add details
                </button>
              ) : null}
              {joinHref ? <JoinMeButton href={joinHref} testId="eating-photo-join-me" /> : null}
            </div>
            {ordered.length > 1 ? (
              <div style={s.heroDotNav} aria-label="More meals">
                {ordered.map((_, dotIndex) => (
                  <button
                    key={dotIndex}
                    type="button"
                    aria-label={`Meal ${dotIndex + 1}`}
                    style={{
                      ...s.heroDot,
                      ...(dotIndex === safeIndex ? s.heroDotActive : null),
                    }}
                    onClick={() => setIndex(dotIndex)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </article>
    </div>
  );
}

export function crewPurposeText(crew) {
  return String(crew?.description || crew?.purpose || "").trim() || null;
}

function crewMemberPreviewList(crew) {
  const preview = crew?.members_preview || crew?.members || [];
  return Array.isArray(preview) ? preview.filter(Boolean) : [];
}

function memberDisplayName(member) {
  return String(member?.display_name || member?.name || "").trim() || "Member";
}

function memberFirstName(member) {
  const full = memberDisplayName(member);
  return full.split(/\s+/)[0] || full;
}

function memberInitial(member) {
  return memberDisplayName(member).slice(0, 1).toUpperCase() || "?";
}

/** Real members only — initial is avatar fallback when no photo; name always shown. */
function CrewMemberStack({ crew }) {
  const preview = crewMemberPreviewList(crew);
  if (!preview.length) return null;

  const total = Math.max(preview.length, Number(crew?.member_count) || preview.length);
  const shown = preview.slice(0, 4);
  const overflow = total > shown.length ? total - shown.length : 0;

  return (
    <div style={s.crewMemberStack} data-testid="crew-member-stack">
      {shown.map((member, index) => {
        const name = memberDisplayName(member);
        const avatar = resolveConsumerMediaUrl(member.avatar_url || member.photo_url || "");
        const role = String(member.role || "").trim();
        return (
          <span
            key={member.id || member.consumer_user_id || `${name}-${index}`}
            style={s.crewMemberChip}
            title={role ? `${name} · ${role}` : name}
            aria-label={role ? `${name}, ${role}` : name}
            data-testid="crew-member-chip"
          >
            <DinerLink userId={member.consumer_user_id || member.user_id} name={name}>
            <span
              style={{
                ...s.crewMemberInit,
                ...(avatar ? s.crewMemberAvatarWrap : null),
                marginLeft: 0,
              }}
            >
              {avatar ? (
                <img src={avatar} alt="" style={s.crewMemberAvatarImg} />
              ) : (
                memberInitial(member)
              )}
            </span>
            </DinerLink>
            <span style={s.crewMemberName} data-testid="crew-member-name">
              {memberFirstName(member)}
              {role === "owner" ? " · owner" : null}
            </span>
          </span>
        );
      })}
      {overflow > 0 ? (
        <span
          style={s.crewMemberOverflow}
          title={`${overflow} more members`}
          aria-label={`${overflow} more members`}
        >
          +{overflow} more
        </span>
      ) : null}
    </div>
  );
}

export function DiningCrewHubCard({
  crew,
  href,
  meta,
  onInvite,
  inviteLabel = "Invite people to join",
  onRequestJoin,
  requestLabel = "Request to join",
  requestDisabled = false,
  onDelete,
  deleteBusy = false,
  onEdit = null,
  editBusy = false,
}) {
  const navigate = useNavigate();
  const title = String(crew?.name || "").trim() || "Untitled";
  const purpose = crewPurposeText(crew);
  const canEdit = typeof onEdit === "function";
  const canDelete = typeof onDelete === "function";
  const canAct = canEdit || canDelete;
  const { open, dismiss, consumeArmedClick, bind } = useLongPressReveal(canAct);

  function handleCardActivate(e) {
    if (consumeArmedClick() || open) {
      e.preventDefault();
      e.stopPropagation();
      if (
        open &&
        !e.target?.closest?.('[data-testid="hub-card-actions"]')
      ) {
        dismiss();
      }
      return;
    }
    if (e.target?.closest?.("button, a")) return;
    if (href) navigate(href);
  }

  return (
    <div
      style={{
        ...s.card,
        ...s.hubCardShell,
        ...(href ? { cursor: "pointer", WebkitTapHighlightColor: "transparent" } : null),
      }}
      data-testid="dining-crew-hub-card"
      role={href ? "link" : undefined}
      tabIndex={href ? 0 : undefined}
      onKeyDown={
        href
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate(href);
              }
            }
          : undefined
      }
      {...bind}
      onClick={handleCardActivate}
    >
      <HubLongPressActions
        open={open}
        onEdit={canEdit ? () => onEdit(crew) : null}
        onDelete={canDelete ? () => onDelete(crew) : null}
        editBusy={editBusy}
        deleteBusy={deleteBusy}
        editAriaLabel={`Edit ${title}`}
        deleteAriaLabel={`Delete ${title}`}
        onDismiss={dismiss}
      />
      <div style={href ? s.cardTitleLink : { fontWeight: 700, fontSize: 15, color: "#0f172a" }}>
        {title}
      </div>
      {purpose ? (
        <div style={s.crewPurpose} data-testid="crew-purpose">
          <span style={s.crewPurposeLabel}>About</span>
          <span>{purpose}</span>
        </div>
      ) : (
        <div style={{ ...s.muted, marginTop: 6 }} data-testid="crew-purpose-missing">
          No description yet
        </div>
      )}
      {meta ? <div style={{ ...s.muted, marginTop: purpose ? 6 : 4 }}>{meta}</div> : null}
      {/* Profile hub: affiliation only — no member avatars (reader is already on that diner). */}
      <div style={s.actions}>
        {onInvite ? (
          <button
            type="button"
            style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }}
            onClick={(e) => {
              e.stopPropagation();
              onInvite(e);
            }}
          >
            {inviteLabel}
          </button>
        ) : null}
        {onRequestJoin ? (
          <button
            type="button"
            style={{
              ...s.primaryBtn,
              appearance: "none",
              cursor: requestDisabled ? "default" : "pointer",
              font: "inherit",
            }}
            disabled={requestDisabled}
            onClick={(e) => {
              e.stopPropagation();
              onRequestJoin(e);
            }}
          >
            {requestLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function NamedShareCard({
  name,
  href,
  meta,
  description,
  onInvite,
  inviteLabel = "Invite people to join",
  onRequestJoin,
  requestLabel = "Request to join",
  requestDisabled = false,
  onDelete,
  deleteBusy = false,
  deleteLabel,
  onEdit = null,
  editBusy = false,
  /**
   * connect — JoinMeButton / Ended (Connect View + peer)
   * edit — JoinMeStatusLine for per-occasion eligibility (Edit View)
   */
  joinMeSurface = "connect",
  /** Connect: join destination or share click when joinable. */
  joinMeHref = null,
  onJoinMeClick = null,
  /** Edit: current Join Me open state + toggle. */
  joinMeOpen = false,
  onJoinMeToggle = null,
  joinMeBusy = false,
  /** Past / ended — muted Ended + faded card (both surfaces). */
  ended = false,
  /**
   * Connect only: join closed → Ended + fade.
   * Edit uses status line Off instead of Ended for closed (still editable).
   */
  joinClosed = false,
}) {
  const navigate = useNavigate();
  const title = String(name || "").trim() || "Untitled";
  const canEdit = typeof onEdit === "function";
  const canDelete = typeof onDelete === "function";
  const canAct = canEdit || canDelete;
  const { open, dismiss, consumeArmedClick, bind } = useLongPressReveal(canAct);
  const joinHref = String(joinMeHref || "").trim() || null;
  const isEdit = joinMeSurface === "edit";
  const deprioritized = Boolean(ended || (!isEdit && joinClosed));
  const connectJoinable =
    !isEdit && !deprioritized && Boolean(joinHref || typeof onJoinMeClick === "function");
  const showEditControl = isEdit && !ended && typeof onJoinMeToggle === "function";

  function handleCardActivate(e) {
    if (consumeArmedClick() || open) {
      e.preventDefault();
      e.stopPropagation();
      if (
        open &&
        !e.target?.closest?.('[data-testid="hub-card-actions"]')
      ) {
        dismiss();
      }
      return;
    }
    if (e.target?.closest?.("button, a")) return;
    if (href) navigate(href);
  }

  let joinSlot = null;
  if (ended || (!isEdit && joinClosed)) {
    joinSlot = <JoinMeEndedLabel />;
  } else if (showEditControl) {
    joinSlot = (
      <JoinMeStatusLine
        open={Boolean(joinMeOpen)}
        onToggle={onJoinMeToggle}
        busy={joinMeBusy}
        testId="named-share-join-me-status"
      />
    );
  } else if (connectJoinable) {
    joinSlot = (
      <JoinMeButton href={joinHref || undefined} onClick={onJoinMeClick} testId="named-share-join-me" />
    );
  }

  return (
    <div
      style={{
        ...s.card,
        ...s.hubCardShell,
        ...(href ? { cursor: "pointer", WebkitTapHighlightColor: "transparent" } : null),
        ...(deprioritized ? { opacity: JOIN_ME_CARD_ENDED_OPACITY } : null),
      }}
      data-testid="named-share-card"
      data-ended={deprioritized ? "1" : undefined}
      data-join-me-surface={joinMeSurface}
      role={href ? "link" : undefined}
      tabIndex={href ? 0 : undefined}
      onKeyDown={
        href
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate(href);
              }
            }
          : undefined
      }
      {...bind}
      onClick={handleCardActivate}
    >
      <HubLongPressActions
        open={open}
        onEdit={canEdit ? () => onEdit() : null}
        onDelete={canDelete ? () => onDelete() : null}
        editBusy={editBusy}
        deleteBusy={deleteBusy}
        editAriaLabel={`Edit ${title}`}
        deleteAriaLabel={deleteLabel || `Delete ${title}`}
        onDismiss={dismiss}
      />
      <div style={s.joinMeTitleRow}>
        <div
          style={{
            ...(href ? s.cardTitleLink : { fontWeight: 700, fontSize: 15, color: "#0f172a" }),
            flex: 1,
            minWidth: 0,
          }}
        >
          {title}
        </div>
        {joinSlot}
      </div>
      {meta ? <div style={s.muted}>{meta}</div> : null}
      {description ? <div style={{ ...s.muted, marginTop: 4 }}>{description}</div> : null}
      <div style={s.actions}>
        {onInvite ? (
          <button
            type="button"
            style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }}
            onClick={(e) => {
              e.stopPropagation();
              onInvite(e);
            }}
          >
            {inviteLabel}
          </button>
        ) : null}
        {onRequestJoin ? (
          <button
            type="button"
            style={{
              ...s.chipBtn,
              appearance: "none",
              cursor: requestDisabled ? "default" : "pointer",
              font: "inherit",
            }}
            disabled={requestDisabled}
            onClick={(e) => {
              e.stopPropagation();
              onRequestJoin(e);
            }}
          >
            {requestLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function isScheduledEatingPlan(plan) {
  if (!plan) return false;
  const place = String(plan.restaurant_name || plan.place_label || "").trim();
  const title = String(plan.title || "").trim();
  return (
    Boolean(plan.restaurant_id) ||
    (Boolean(place) && place !== title) ||
    /^(@home|Homemade)/i.test(place)
  );
}

export function ConnectionFoodCard({ item }) {
  const name = item.peer?.display_name || "A diner";
  const restaurantName = item.restaurant_name;
  const joinHref = item.join_me_href;
  const restHref = restaurantHref(item);
  const href = foodHref(item);
  return (
    <div style={s.card} data-testid="connections-eating-card">
      <div style={s.joinMeTitleRow}>
        <strong style={{ display: "block", fontSize: 14, flex: 1, minWidth: 0 }}>{name}</strong>
        {joinHref ? <JoinMeButton href={joinHref} testId="connections-eating-join-me" /> : null}
      </div>
      {item.photo_url ? (
        <img
          src={resolveConsumerMediaUrl(item.photo_url)}
          alt=""
          style={{ width: "100%", height: 168, objectFit: "cover", borderRadius: 10, marginTop: 10 }}
        />
      ) : null}
      <Link to={href} style={{ ...s.link, display: "block", marginTop: 8, fontSize: 15, fontWeight: 800 }}>
        {item.food_name}
      </Link>
      {restaurantName ? (
        restHref ? (
          <Link to={restHref} style={{ ...s.muted, display: "block", marginTop: 4 }}>
            {restaurantName}
          </Link>
        ) : (
          <div style={{ ...s.muted, marginTop: 4 }}>{restaurantName}</div>
        )
      ) : null}
      <EatingSocialActions item={item} testId="connections-eating-social-actions" />
      <div style={s.actions}>
        {item.menu_item_id || item.menu_item_href ? (
          <Link to={href} style={s.chipBtn}>
            View Menu Item
          </Link>
        ) : (
          <Link to={href} style={s.chipBtn}>
            View food
          </Link>
        )}
      </div>
    </div>
  );
}

export function EatingPlanRestaurantMark({ plan, name, size = "row" }) {
  const visual = resolveEatingPlanVisual(plan);
  if (!visual) return null;

  if (visual.source === "logo") {
    return (
      <div
        style={size === "detail" ? s.planCardMarkDetail : s.planCardMark}
        data-testid="eating-plan-logo"
        aria-hidden
      >
        <img src={visual.url} alt="" style={s.planCardMarkLogo} />
      </div>
    );
  }

  if (visual.source === "billboard") {
    return (
      <div
        style={size === "detail" ? s.planCardMarkDetail : s.planCardMark}
        data-testid="eating-plan-billboard"
        aria-hidden
      >
        <img src={visual.url} alt="" style={s.planCardMarkBillboard} />
        <div style={s.planCardMarkBillboardScrim}>
          <span style={s.planCardMarkBillboardName}>{name}</span>
        </div>
      </div>
    );
  }

  return null;
}

export function FuturePlanRow({
  plan,
  open,
  onToggle,
  onOpenCalendar,
  onAddDetails,
  onAddPlanVideo,
  onDelete,
  deleteBusy = false,
  onEdit = null,
  editBusy = false,
  /** Edit View: per-occasion Join Me eligibility. Connect/peer omit. */
  onJoinMeToggle = null,
  joinMeBusy = false,
  /** When false, Connect/peer presentation (JoinMeButton). Default true for owner edit. */
  editJoinMe = false,
}) {
  const when = formatPlanBracketDate(plan?.plan_date);
  const name = futurePlanRestaurantName(plan);
  const { meal, notes } = futurePlanDetailParts(plan);
  const canEditRow = typeof onEdit === "function";
  const canDelete = typeof onDelete === "function";
  const canAct = canEditRow || canDelete;
  const joinHref = planJoinHref(plan);
  const ended = Boolean(plan?.is_past || plan?.status === "ended" || plan?.closed);
  const joinOpen = Boolean(plan?.joinable) && !ended;
  const isEdit = Boolean(editJoinMe);
  const deprioritized = Boolean(ended || (!isEdit && !joinOpen));
  const {
    open: actionsOpen,
    dismiss,
    consumeArmedClick,
    bind,
  } = useLongPressReveal(canAct);

  function handleRowActivate() {
    if (consumeArmedClick() || actionsOpen) {
      dismiss();
      return;
    }
    if (onOpenCalendar) onOpenCalendar(plan);
    else onToggle?.();
  }

  let joinSlot = null;
  if (ended || (!isEdit && !joinOpen)) {
    joinSlot = <JoinMeEndedLabel />;
  } else if (isEdit && typeof onJoinMeToggle === "function") {
    joinSlot = (
      <JoinMeStatusLine
        open={joinOpen}
        onToggle={(next) => onJoinMeToggle(plan, next)}
        busy={joinMeBusy}
        testId="plan-row-join-me-status"
      />
    );
  } else if (joinOpen) {
    joinSlot = <JoinMeButton href={joinHref || undefined} testId="plan-row-join-me" />;
  }

  return (
    <div
      style={{
        ...s.hubCardShell,
        ...(deprioritized ? { opacity: JOIN_ME_CARD_ENDED_OPACITY } : null),
      }}
      data-testid="future-plan-row"
      data-ended={deprioritized ? "1" : undefined}
      data-join-me-surface={isEdit ? "edit" : "connect"}
      {...bind}
    >
      <HubLongPressActions
        open={actionsOpen}
        testIdPrefix="future-plan"
        onEdit={canEditRow ? () => onEdit(plan) : null}
        onDelete={canDelete ? () => onDelete(plan) : null}
        editBusy={editBusy}
        deleteBusy={deleteBusy}
        editAriaLabel={`Edit eating plan ${name}`}
        deleteAriaLabel={`Delete eating plan ${name}`}
        onDismiss={dismiss}
      />
      <div
        style={{
          ...s.planRowCompact,
          ...(open ? s.planRowCompactOpen : null),
          display: "block",
        }}
      >
        {when ? (
          <button
            type="button"
            style={{
              appearance: "none",
              border: "none",
              background: "transparent",
              padding: 0,
              margin: 0,
              font: "inherit",
              textAlign: "left",
              cursor: "pointer",
              width: "100%",
            }}
            onClick={handleRowActivate}
            aria-expanded={open}
          >
            <div style={s.planCardDate}>{when}</div>
          </button>
        ) : null}
        <div style={s.joinMeTitleRow}>
          <button
            type="button"
            style={{
              appearance: "none",
              border: "none",
              background: "transparent",
              padding: 0,
              margin: 0,
              font: "inherit",
              textAlign: "left",
              cursor: "pointer",
              flex: 1,
              minWidth: 0,
            }}
            onClick={handleRowActivate}
            aria-expanded={open}
          >
            <div style={s.planCardTitle}>{name}</div>
          </button>
          {joinSlot}
        </div>
        <button
          type="button"
          style={{
            appearance: "none",
            border: "none",
            background: "transparent",
            padding: 0,
            margin: 0,
            font: "inherit",
            textAlign: "left",
            cursor: "pointer",
            width: "100%",
          }}
          onClick={handleRowActivate}
          aria-expanded={open}
        >
          <div style={s.planCardMeta}>{[meal, notes].filter(Boolean).join(" · ")}</div>
        </button>
      </div>
      {open ? (
        <div data-testid="future-plan-detail">
          <EatingPlanCard
            plan={plan}
            onAddDetails={onAddDetails}
            onAddPlanVideo={onAddPlanVideo}
          />
        </div>
      ) : null}
    </div>
  );
}

export function EatingPlanCard({ plan, onAddDetails, onAddPlanVideo }) {
  const when = formatPlanWhen(plan.plan_date);
  const { restaurant, meal, notes } = futurePlanDetailParts(plan);
  const visual = resolveEatingPlanVisual(plan);
  const showNameText = !visual;
  const hasPlanVideo = Boolean(String(plan.video_url || "").trim());
  const showAddPlanVideo =
    typeof onAddPlanVideo === "function" && plan.is_creator !== false && !hasPlanVideo;
  const place =
    plan.restaurant_id || (plan.place_label && plan.place_label !== plan.title) ? restaurant : "";
  const restHref = restaurantHref({
    restaurant_id: plan.restaurant_id,
    restaurant_slug: plan.restaurant_slug,
    slug: plan.restaurant_slug,
    city: plan.restaurant_city,
    state: plan.restaurant_state,
  });
  return (
    <div style={s.card} data-testid="eating-plan-card">
      {when ? <div style={{ fontWeight: 800 }}>{when}</div> : null}
      {meal ? <div style={s.muted}>{meal}</div> : null}
      {place ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
          <EatingPlanRestaurantMark plan={plan} name={restaurant} size="detail" />
          {showNameText ? <div style={{ fontWeight: 700 }}>{restaurant}</div> : null}
        </div>
      ) : (
        <div style={s.muted}>Add restaurant, dish, and details</div>
      )}
      {notes ? <div style={{ ...s.muted, marginTop: 4 }}>{notes}</div> : null}
      <div style={s.muted}>
        {plan.joinable ? `${plan.joiner_count || 0}/${plan.join_capacity || 0} joined` : "Just me"}
      </div>
      <div style={s.actions}>
        {showAddPlanVideo ? (
          <button
            type="button"
            style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }}
            data-testid="plan-add-video"
            onClick={() => onAddPlanVideo(plan)}
          >
            Add plan video
          </button>
        ) : null}
        {onAddDetails ? (
          <button type="button" style={{ ...s.chipBtn, appearance: "none", cursor: "pointer", font: "inherit" }} onClick={() => onAddDetails(plan)}>
            Add details
          </button>
        ) : (
          <Link to={`/account/what-we-doing/${plan.token}`} style={s.chipBtn}>
            Plan
          </Link>
        )}
        {restHref ? (
          <Link to={restHref} style={s.chipBtn}>
            Restaurant
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function PlanCard({ item }) {
  const name = item.peer?.display_name || "A diner";
  const when = formatPlanWhen(item.plan_date);
  const place = item.restaurant_name
    ? `Dinner at ${item.restaurant_name}`
    : item.looking_for_place
      ? "Looking for somewhere to eat"
      : item.title;
  const joinHref = String(item.join_me_href || "").trim() || null;
  return (
    <div style={s.card} data-testid="connections-planning-card">
      <div style={s.joinMeTitleRow}>
        <strong style={{ display: "block", fontSize: 14, flex: 1, minWidth: 0 }}>{name}</strong>
        {joinHref ? <JoinMeButton href={joinHref} testId="connections-planning-join-me" /> : null}
      </div>
      {when ? <div style={{ marginTop: 4, fontWeight: 800 }}>{when}</div> : null}
      <div style={{ marginTop: 4, color: "#475467", fontSize: 14 }}>{place}</div>
      <div style={s.actions}>
        {item.href ? (
          <Link to={item.href} style={s.chipBtn}>
            View Plan
          </Link>
        ) : null}
        {!joinHref && item.restaurant_id ? (
          <InviteToEatButton
            restaurantId={item.restaurant_id}
            restaurantName={item.restaurant_name}
            size="compact"
          />
        ) : null}
      </div>
    </div>
  );
}

function formatPlanWhen(planDate) {
  const raw = String(planDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";
  const d = new Date(`${raw}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}

/** Shared want-list cards for My Menuply and Connection peer hubs. */
function WantToEatCard({
  want,
  readOnly,
  isScroll,
  onSelectItem,
  onEdit,
  onDelete,
  deleteBusy,
  onRequestMmt,
  onViewMmt,
}) {
  const href = want.menu_item_id
    ? `/menu-items/${encodeURIComponent(String(want.menu_item_id))}`
    : null;
  const visual = resolveEatingDishVisual(want);
  // Peer hubs: graphic-first (poster/still) — videos play on owner profile or Feed.
  const graphicOnly = Boolean(readOnly);
  const playVideo = !graphicOnly && visual?.kind === "video";
  const stillUrl =
    visual?.kind === "video"
      ? visual.posterFallbackUrl || ""
      : visual?.url || "";
  const stillSource =
    visual?.kind === "video"
      ? visual.posterFallbackSource || ""
      : visual?.source;
  const hasDishMedia = playVideo
    ? visual?.source === "dish"
    : stillSource === "dish" && Boolean(stillUrl);
  const showLogo = !playVideo && stillSource === "logo" && Boolean(stillUrl);
  const showBillboard = !playVideo && stillSource === "billboard" && Boolean(stillUrl);
  const showHeroVisual = playVideo || hasDishMedia || showBillboard;
  const place = String(want.restaurant_name || "").trim();
  const foodName = String(want.food_name || "").trim() || "Want";
  const canDelete = !readOnly && typeof onDelete === "function" && want?.id != null;
  const canEditWant = !readOnly && typeof onEdit === "function" && want?.id != null;
  const { open, dismiss, consumeArmedClick, bind } = useLongPressReveal(canDelete || canEditWant);

  // Scroll rail matches Restaurants I Follow visit cards (140×100 media + copy).
  const cardStyle = isScroll ? wantStyles.scrollCardPhoto : wantStyles.card;
  const shellStyle = isScroll
    ? {
        position: "relative",
        flex: cardStyle.flex,
        width: cardStyle.width || undefined,
        scrollSnapAlign: "start",
        flexShrink: 0,
      }
    : { position: "relative", width: "100%" };

  let mediaBlock;
  if (showHeroVisual) {
    mediaBlock = (
      <div
        style={isScroll ? wantStyles.scrollPhotoWrap : wantStyles.stackPhotoWrap}
        data-testid={
          showBillboard ? "want-to-eat-billboard-media" : "want-to-eat-dish-media"
        }
      >
        {playVideo ? (
          <video
            src={visual.url}
            style={isScroll ? wantStyles.scrollPhoto : wantStyles.stackPhoto}
            playsInline
            muted
            autoPlay
            loop
            preload="auto"
            data-testid="want-to-eat-owner-video"
          />
        ) : stillUrl ? (
          <img
            src={stillUrl}
            alt=""
            style={isScroll ? wantStyles.scrollPhoto : wantStyles.stackPhoto}
            data-testid={graphicOnly ? "want-to-eat-peer-graphic" : "want-to-eat-still"}
          />
        ) : (
          <div
            style={isScroll ? wantStyles.scrollThumbMini : wantStyles.scrollThumbPlaceholder}
            aria-hidden
            data-testid="want-to-eat-peer-graphic"
          >
            <WannaGoPlateIcon size={isScroll ? 28 : 40} color="#94a3b8" />
          </div>
        )}
      </div>
    );
  } else if (showLogo) {
    mediaBlock = (
      <div
        style={isScroll ? wantStyles.scrollPhotoWrap : wantStyles.thumbPlaceholder}
        data-testid="want-to-eat-logo"
      >
        <img
          src={visual.url}
          alt=""
          style={isScroll ? wantStyles.scrollPhoto : wantStyles.logoThumb}
        />
      </div>
    );
  } else {
    mediaBlock = (
      <div
        style={isScroll ? wantStyles.scrollThumbMini : wantStyles.thumbPlaceholder}
        aria-hidden
        data-testid="want-to-eat-placeholder"
      >
        <WannaGoPlateIcon size={isScroll ? 28 : 40} color="#94a3b8" />
      </div>
    );
  }

  const copyBlock = (
    <div
      style={isScroll ? wantStyles.scrollCopy : wantStyles.copy}
      data-testid="want-to-eat-copy"
    >
      <div style={isScroll ? wantStyles.scrollTitle : wantStyles.title}>{foodName}</div>
      {place ? (
        <div style={isScroll ? wantStyles.scrollMeta : socialType.meta}>{place}</div>
      ) : null}
      {readOnly || isScroll ? null : want.menu_item_id ? (
        <div style={wantStyles.hint}>Menu item linked</div>
      ) : (
        <div style={wantStyles.hint}>Tap to link restaurant and menu item</div>
      )}
    </div>
  );

  const body = isScroll ? (
    <>
      {mediaBlock}
      {copyBlock}
    </>
  ) : (
    <div
      style={
        showHeroVisual
          ? wantStyles.stackPhotoRow
          : wantStyles.row
      }
    >
      {mediaBlock}
      {copyBlock}
    </div>
  );

  let main;
  if (href) {
    main = (
      <Link
        to={href}
        style={cardStyle}
        data-testid="want-to-eat-item-link"
        onClick={(e) => {
          if (consumeArmedClick() || open) {
            e.preventDefault();
            dismiss();
          }
        }}
      >
        {body}
      </Link>
    );
  } else if (readOnly) {
    main = (
      <div style={cardStyle} data-testid="want-to-eat-item-body">
        {body}
      </div>
    );
  } else {
    main = (
      <button
        type="button"
        style={cardStyle}
        data-testid="want-to-eat-item-body"
        onClick={() => {
          if (consumeArmedClick()) return;
          if (open) {
            dismiss();
            return;
          }
          onSelectItem?.(want);
        }}
      >
        {body}
      </button>
    );
  }

  return (
    <div style={shellStyle} data-testid="want-to-eat-item" {...bind}>
      {main}
      {!readOnly && want?.mmt_request?.id && onViewMmt ? (
        <div style={wantStyles.mmtRow} data-testid="want-mmt-actions">
          <button
            type="button"
            style={wantStyles.mmtBtn}
            data-testid="want-mmt-view"
            onClick={() => onViewMmt?.(want.mmt_request)}
          >
            Make Me This
            {Number(want.mmt_request.response_count) > 0
              ? ` · ${Number(want.mmt_request.response_count)} offer${
                  Number(want.mmt_request.response_count) === 1 ? "" : "s"
                }`
              : ""}
          </button>
        </div>
      ) : null}
      {readOnly && want?.mmt_request?.id && onViewMmt ? (
        <div style={wantStyles.mmtRow} data-testid="want-mmt-peer">
          <button
            type="button"
            style={wantStyles.mmtBtn}
            data-testid="want-mmt-respond"
            onClick={() => onViewMmt?.(want.mmt_request)}
          >
            {want.mmt_request.viewer_has_responded
              ? "View Make Me This"
              : "Make Me This"}
          </button>
        </div>
      ) : null}
      {open ? (
        <HubLongPressActions
          open={open}
          onEdit={canEditWant ? () => onEdit(want) : null}
          onDelete={canDelete ? () => onDelete(want) : null}
          deleteBusy={deleteBusy}
          editLabel="Edit"
          deleteLabel="Delete"
          deleteAriaLabel={`Delete ${foodName}`}
          testIdPrefix="want-to-eat"
          onDismiss={dismiss}
        />
      ) : null}
    </div>
  );
}

export function WantToEatList({
  items = [],
  readOnly = false,
  onSelectItem,
  onEdit,
  onDelete,
  deleteBusy = false,
  onRequestMmt,
  onViewMmt,
  emptyMessage = null,
  limit = 12,
  layout = "stack",
}) {
  const rows = (items || []).slice(0, limit);
  if (!rows.length) {
    return emptyMessage ? (
      <p style={s.muted} data-testid="want-to-eat-empty">
        {emptyMessage}
      </p>
    ) : null;
  }

  const isScroll = layout === "scroll";
  const listStyle = isScroll ? wantStyles.scrollList : wantStyles.list;

  return (
    <div style={listStyle} data-testid="want-to-eat-list">
      {rows.map((want) => (
        <WantToEatCard
          key={want.id}
          want={want}
          readOnly={readOnly}
          isScroll={isScroll}
          onSelectItem={onSelectItem}
          onEdit={onEdit}
          onDelete={onDelete}
          deleteBusy={deleteBusy}
          onRequestMmt={onRequestMmt}
          onViewMmt={onViewMmt}
        />
      ))}
    </div>
  );
}

/**
 * Restaurant dining intent card — same Wish List section as menu-item wants.
 * Internally kind=dining_intent (not diner_want_to_eat). Invite someone lives in CravingsInviteSheet.
 */
function WannaGoRestaurantCard({
  intent,
  readOnly,
  isScroll,
  onDelete,
  deleteBusy,
}) {
  const place = String(intent.restaurant_name || "").trim() || "Restaurant";
  const href = restaurantHref({
    restaurant_id: intent.restaurant_id,
    restaurant_slug: intent.restaurant_slug,
    slug: intent.restaurant_slug,
    city: intent.city,
    state: intent.state,
  });
  const logo = String(intent.restaurant_logo_url || "").trim();
  const billboard = String(intent.restaurant_billboard_image_url || "").trim();
  const thumb = billboard || logo;
  const intentLabel =
    DINING_INTENT_LABELS[intent.intent_type] || DINING_INTENT_LABELS.want_to_go;
  const canDelete = !readOnly && typeof onDelete === "function" && intent?.id != null;
  const { open, dismiss, consumeArmedClick, bind } = useLongPressReveal(canDelete);

  const cardStyle = isScroll ? wantStyles.scrollCardPhoto : wantStyles.card;
  const shellStyle = isScroll
    ? {
        position: "relative",
        flex: cardStyle.flex,
        width: cardStyle.width || undefined,
        scrollSnapAlign: "start",
        flexShrink: 0,
      }
    : { position: "relative", width: "100%" };

  const mediaBlock = thumb ? (
    <div
      style={isScroll ? wantStyles.scrollPhotoWrap : wantStyles.stackPhotoWrap}
      data-testid="wanna-go-media"
    >
      <img
        src={thumb}
        alt=""
        style={isScroll ? wantStyles.scrollPhoto : wantStyles.stackPhoto}
      />
    </div>
  ) : (
    <div
      style={isScroll ? wantStyles.scrollThumbMini : wantStyles.thumbPlaceholder}
      aria-hidden
      data-testid="wanna-go-placeholder"
    >
      <WannaGoPlateIcon size={isScroll ? 28 : 40} color="#94a3b8" />
    </div>
  );

  const copyBlock = (
    <div
      style={isScroll ? wantStyles.scrollCopy : wantStyles.copy}
      data-testid="wanna-go-copy"
    >
      <div style={isScroll ? wantStyles.scrollTitle : wantStyles.title}>{place}</div>
      <div style={isScroll ? wantStyles.scrollMeta : socialType.meta}>{intentLabel}</div>
    </div>
  );

  const body = isScroll ? (
    <>
      {mediaBlock}
      {copyBlock}
    </>
  ) : (
    <div
      style={
        thumb ? wantStyles.stackPhotoRow : wantStyles.row
      }
    >
      {mediaBlock}
      {copyBlock}
    </div>
  );

  const main = href ? (
    <Link
      to={href}
      style={cardStyle}
      data-testid="wanna-go-item-link"
      onClick={(e) => {
        if (consumeArmedClick() || open) {
          e.preventDefault();
          dismiss();
        }
      }}
    >
      {body}
    </Link>
  ) : (
    <div style={cardStyle} data-testid="wanna-go-item-body">
      {body}
    </div>
  );

  return (
    <div style={shellStyle} data-testid="wanna-go-item" {...bind}>
      {main}
      {open ? (
        <button
          type="button"
          style={s.mealHolderDelete}
          data-testid="wanna-go-delete"
          aria-label={`Remove ${place}`}
          disabled={deleteBusy}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (deleteBusy) return;
            dismiss();
            onDelete?.(intent);
          }}
        >
          Delete
        </button>
      ) : null}
    </div>
  );
}

/**
 * One Wish List rail: restaurant dining intents + menu-item wants.
 * Separate stores; unified diner UI.
 */
export function WantToEatUnifiedList({
  wants = [],
  diningIntents = [],
  readOnly = false,
  onSelectItem,
  onEditWant,
  onDeleteWant,
  onDeleteDiningIntent,
  deleteBusy = false,
  onViewMmt,
  limit = 16,
  layout = "scroll",
}) {
  const intentRows = (diningIntents || []).slice(0, limit);
  const wantBudget = Math.max(0, limit - intentRows.length);
  const wantRows = (wants || []).slice(0, wantBudget);
  if (!intentRows.length && !wantRows.length) return null;

  const isScroll = layout === "scroll";
  const listStyle = isScroll ? wantStyles.scrollList : wantStyles.list;

  return (
    <div style={listStyle} data-testid="want-to-eat-list">
      {intentRows.map((intent) => (
        <WannaGoRestaurantCard
          key={`di-${intent.id}`}
          intent={intent}
          readOnly={readOnly}
          isScroll={isScroll}
          onDelete={onDeleteDiningIntent}
          deleteBusy={deleteBusy}
        />
      ))}
      {wantRows.map((want) => (
        <WantToEatCard
          key={`w-${want.id}`}
          want={want}
          readOnly={readOnly}
          isScroll={isScroll}
          onSelectItem={onSelectItem}
          onEdit={onEditWant}
          onDelete={onDeleteWant}
          deleteBusy={deleteBusy}
          onViewMmt={onViewMmt}
        />
      ))}
    </div>
  );
}

const wantStyles = {
  list: { display: "grid", gap: 10 },
  scrollList: {
    display: "flex",
    gap: 12,
    overflowX: "auto",
    paddingBottom: 4,
    WebkitOverflowScrolling: "touch",
    scrollbarWidth: "none",
  },
  card: {
    display: "block",
    width: "100%",
    textAlign: "left",
    textDecoration: "none",
    color: "inherit",
    borderRadius: 14,
    border: "1px solid #e5e7eb",
    background: "#fff",
    padding: 0,
    overflow: "hidden",
    cursor: "pointer",
    font: "inherit",
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.06)",
  },
  scrollCard: {
    display: "block",
    flex: "0 0 140px",
    width: 140,
    scrollSnapAlign: "start",
    textAlign: "left",
    textDecoration: "none",
    color: "inherit",
    borderRadius: 14,
    border: "1px solid #d1fae5",
    background: "#fff",
    padding: 0,
    overflow: "hidden",
    cursor: "pointer",
    font: "inherit",
    boxShadow: "0 6px 18px rgba(20, 83, 45, 0.08)",
  },
  /** Same window as Restaurants I Follow visit cards. */
  scrollCardPhoto: {
    display: "block",
    flex: "0 0 140px",
    width: 140,
    scrollSnapAlign: "start",
    textAlign: "left",
    textDecoration: "none",
    color: "inherit",
    borderRadius: 14,
    border: "1px solid #d1fae5",
    background: "#fff",
    padding: 0,
    overflow: "hidden",
    cursor: "pointer",
    font: "inherit",
    boxShadow: "0 6px 18px rgba(20, 83, 45, 0.08)",
  },
  row: { display: "flex", gap: 0, alignItems: "stretch" },
  stackPhotoRow: { display: "flex", flexDirection: "column", alignItems: "stretch" },
  scrollRow: { display: "flex", flexDirection: "column", alignItems: "stretch" },
  thumb: {
    width: 112,
    minHeight: 112,
    objectFit: "cover",
    flexShrink: 0,
    display: "block",
    background: "#f1f5f9",
  },
  stackPhotoWrap: {
    position: "relative",
    width: "100%",
    minHeight: 180,
    background: "#0f172a",
  },
  stackPhoto: {
    width: "100%",
    height: 180,
    objectFit: "cover",
    display: "block",
  },
  scrollPhotoWrap: {
    position: "relative",
    width: "100%",
    height: 100,
    flexShrink: 0,
    overflow: "hidden",
    background: "#ecfdf5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  scrollPhoto: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },
  scrollThumbMini: {
    width: "100%",
    height: 100,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    background: "linear-gradient(180deg, #ecfdf5, #f0fdf4)",
    fontSize: 28,
  },
  scrollPhotoScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: "28px 10px 10px",
    background: "linear-gradient(180deg, transparent 0%, rgba(15,23,42,0.82) 100%)",
    color: "#fff",
  },
  scrollPhotoTitle: {
    fontSize: 14,
    fontWeight: 800,
    lineHeight: 1.25,
    letterSpacing: "-0.01em",
  },
  scrollPhotoMeta: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: 600,
    opacity: 0.9,
  },
  logoThumb: {
    width: "72%",
    height: "72%",
    maxWidth: 88,
    maxHeight: 88,
    objectFit: "contain",
    display: "block",
  },
  thumbPlaceholder: {
    width: 112,
    minHeight: 112,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f8fafc",
    fontSize: 28,
  },
  scrollThumbPlaceholder: {
    width: "100%",
    height: 100,
    display: "grid",
    placeItems: "center",
    background: "linear-gradient(180deg, #ecfdf5, #f0fdf4)",
    fontSize: 28,
  },
  copy: { padding: "12px 14px", flex: 1, minWidth: 0 },
  scrollCopy: {
    padding: "10px 10px 12px",
    minWidth: 0,
  },
  title: { fontWeight: 800, fontSize: 15, color: "#0f172a", marginBottom: 4, lineHeight: 1.25 },
  scrollTitle: {
    fontWeight: 800,
    fontSize: 13,
    color: "#14532d",
    lineHeight: 1.25,
    overflow: "hidden",
    textOverflow: "ellipsis",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
  },
  scrollMeta: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: 600,
    color: "#64748b",
    lineHeight: 1.2,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  hint: { fontSize: 12, color: "#64748b", marginTop: 6 },
  mmtRow: { marginTop: 6, display: "flex", justifyContent: "flex-start", paddingLeft: 2 },
  mmtBtn: {
    border: "none",
    background: "transparent",
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 700,
    padding: "2px 0",
    cursor: "pointer",
    textAlign: "left",
  },
};
