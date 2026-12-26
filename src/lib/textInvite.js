/**
 * Invite by text message (Andre 2026-12-26): opens Messages with the invite written and nobody
 * picked. A computer that can't text copies the message instead.
 */
export const planInviteMessage = (title, sharePath) => `${title} — want to come? ${window.location.origin}${sharePath}`;
/** Who's Available with no plan in hand. */
export const openInviteMessage = () => `Want to get something to eat? ${window.location.origin}`;
export const canTextFromHere = (ua = globalThis.navigator?.userAgent || "") => /iPhone|iPad|iPod|Android|Macintosh/i.test(ua);
export const smsHref = (message) => `sms:?&body=${encodeURIComponent(message)}`;
