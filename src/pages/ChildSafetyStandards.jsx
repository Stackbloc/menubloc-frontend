import React from "react";
import LegalDocumentPage from "../components/legal/LegalDocumentPage.jsx";
import { CHILD_SAFETY_DOCUMENT } from "../content/legal.js";

export default function ChildSafetyStandards() {
  return <LegalDocumentPage eyebrow="Child safety" titleKey="childSafety.title" document={CHILD_SAFETY_DOCUMENT} />;
}
