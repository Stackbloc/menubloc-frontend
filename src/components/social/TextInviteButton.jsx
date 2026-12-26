import { useState } from "react";
import { canTextFromHere, smsHref } from "../../lib/textInvite.js";

/** The second way to invite, after Invite people / Who's Available (Andre 2026-12-26: text goes last). */
export default function TextInviteButton({ message, testId }) {
  const [copied, setCopied] = useState(false);
  if (canTextFromHere()) {
    return <a href={smsHref(message)} style={style} data-testid={testId}>Invite by text message</a>;
  }
  return (
    <button
      type="button"
      style={style}
      data-testid={testId}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(message);
          setCopied(true);
        } catch {
          window.prompt("Copy this invite and text it:", message);
        }
      }}
    >
      {copied ? "Invite copied. Paste it in a text." : "Copy invite to text"}
    </button>
  );
}

const style = { display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 16px", borderRadius: 999, border: "1px solid #0f7a24", background: "#fff", color: "#0f7a24", fontWeight: 700, fontSize: 15, fontFamily: "inherit", textDecoration: "none", cursor: "pointer" };
