/** 2026-12-04 · Plan 85: shared look of the two small social windows (On the Way, restaurant Review). */
import { mobileDialogBackdrop, mobileDialogPanel } from "../../pages/consumer/myMenuply/mobileDialogLayout.js";
import { PLUM } from "../../lib/onTheWay.js";

const ink = "#101828";
const muted = "#667085";

export const socialModal = {
  backdrop: mobileDialogBackdrop({ zIndex: 2200 }),
  panel: mobileDialogPanel("86vh", { padding: "18px 16px 16px", gap: 10, overflowY: "auto", color: ink, textAlign: "left" }),
  title: { margin: 0, fontSize: 18, lineHeight: "24px", fontWeight: 800, color: ink },
  strong: { margin: 0, fontSize: 15, lineHeight: "21px", fontWeight: 700, color: ink },
  body: { margin: 0, fontSize: 15, lineHeight: "21px", color: ink, overflowWrap: "anywhere" },
  note: { margin: 0, fontSize: 13, lineHeight: "18px", color: muted },
  on: { margin: 0, fontSize: 15, lineHeight: "21px", fontWeight: 700, color: PLUM.fill },
  error: { margin: 0, fontSize: 13, lineHeight: "18px", color: "#B42318" },
  link: { alignSelf: "flex-start", border: "none", background: "none", padding: "4px 0", fontSize: 14, fontWeight: 700, color: PLUM.fill, cursor: "pointer" },
  input: { width: "100%", boxSizing: "border-box", border: "1px solid #D0D5DD", borderRadius: 10, padding: "10px 12px", fontSize: 16, color: ink, background: "#fff" },
  row: { display: "block", width: "100%", textAlign: "left", border: "none", borderBottom: "1px solid #EAECF0", background: "none", padding: "10px 2px", fontSize: 15, color: ink, cursor: "pointer" },
  actions: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 4 },
  quiet: { border: "none", background: "none", padding: "8px 0", fontSize: 15, fontWeight: 600, color: muted, cursor: "pointer" },
  go: { border: "none", background: "none", padding: "8px 0", fontSize: 15, fontWeight: 800, color: PLUM.fill, cursor: "pointer" },
};
