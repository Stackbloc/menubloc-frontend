/**
 * A diner's picture always opens their profile (Andre 2026-12-26). The profile page itself decides what the
 * viewer may see, and sends my own id and my Connects' to the right view. No id (a link guest, a hidden
 * attendee) means there is no profile, so the picture is just a picture.
 * A span, not an <a>: many pictures sit inside a row that is already a link or a button.
 */
import React from "react";
import { useInRouterContext, useNavigate } from "react-router-dom";

export default function DinerLink({ userId, name, children, style }) {
  const inRouter = useInRouterContext();
  const id = Number(userId);
  if (!inRouter || !Number.isInteger(id) || id <= 0) return <>{children}</>;
  return (
    <ProfileSpan id={id} name={name} style={style}>
      {children}
    </ProfileSpan>
  );
}

function ProfileSpan({ id, name, style, children }) {
  const navigate = useNavigate();
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/account/diners/${id}`);
  };
  return (
    <span
      role="link"
      tabIndex={0}
      aria-label={name ? `${name}'s profile` : "Diner profile"}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter") open(e);
      }}
      style={{ display: "inline-flex", flexShrink: 0, cursor: "pointer", ...style }}
      data-testid={`diner-avatar-${id}`}
    >
      {children}
    </span>
  );
}
