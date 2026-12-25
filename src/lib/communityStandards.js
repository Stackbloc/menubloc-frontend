/**
 * Affirmative acceptance of the Community Standards before posting (Apple / Google Play UGC). The server
 * refuses a post with `legal_consent_required`; we ask once, record it, and send the post again. One
 * wrapper around fetch, so every posting surface has it.
 */
export const STANDARDS_VERSION = "community_standards_v2026_12_25";
const HEADER = "x-menuply-standards";
const KEY = "menuply_community_standards";

const accepted = () => {
  try {
    return localStorage.getItem(KEY) === STANDARDS_VERSION;
  } catch {
    return false;
  }
};

const MESSAGE =
  "Menuply Community Standards: no hateful, sexual, violent or harassing posts, and nothing that exploits or endangers children. Posts that break these rules are removed and accounts can be disabled. Full terms: menuply.com/terms\n\nPress OK to agree and post.";

export function installCommunityStandardsGate(win = window) {
  const realFetch = win.fetch.bind(win);
  win.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || "";
    const isWrite = /^(POST|PUT|PATCH)$/i.test(init.method || "") && /\/(api\/consumer|api\/public|api\/cluster-wall|public)\//.test(url);
    if (!isWrite) return realFetch(input, init);
    const send = () => {
      if (!accepted()) return realFetch(input, init);
      const headers = new Headers(init.headers || {});
      headers.set(HEADER, STANDARDS_VERSION);
      return realFetch(input, { ...init, headers });
    };
    const res = await send();
    if (res.status !== 403) return res;
    const body = await res.clone().json().catch(() => null);
    if (body?.code !== "legal_consent_required" || !win.confirm(MESSAGE)) return res;
    try {
      localStorage.setItem(KEY, STANDARDS_VERSION);
    } catch {
      return res;
    }
    await realFetch(new URL("/api/consumer/standards/accept", new URL(url, win.location.href)), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", [HEADER]: STANDARDS_VERSION },
      body: JSON.stringify({ version: STANDARDS_VERSION }),
    });
    return send();
  };
}
