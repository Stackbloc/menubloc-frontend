import React from "react";
import { Link } from "react-router-dom";
import OwnerLayout from "./OwnerLayout.jsx";
import HeldMenuVerificationPanel, { awaitingVerification, outcomeText } from "../../components/HeldMenuVerificationPanel.jsx";
import { getHeldForVerification, getHeldSubmission, verifyHeldSubmission } from "../../lib/ownerMenuVerificationApi.js";

export { awaitingVerification, outcomeText };

/** Owner → Menus to verify (R-025): platform reviewers. The panel and the server rule are shared with the operator screen. */
export default function OwnerMenuVerification() {
  const api = {
    list: () => getHeldForVerification(),
    detail: (src, id) => getHeldSubmission(src, id),
    verify: (src, id) => verifyHeldSubmission(src, id),
  };
  return (
    <OwnerLayout title="Menus to verify">
      <HeldMenuVerificationPanel api={api} intro={<>{" "}<Link to="/owner/held-menus">Held menus (CK review)</Link></>} />
    </OwnerLayout>
  );
}
