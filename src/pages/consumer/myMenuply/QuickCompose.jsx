/**
 * One-line compose — type and post, optional photo or video via camera icon.
 */

import { useState } from "react";
import MenuplyMediaPicker from "../../../components/social/MenuplyMediaPicker.jsx";
import { isVideoFile } from "../../../lib/eatingMediaUtils.js";
import { socialBtn } from "../../../lib/socialDesignTokens.js";
import ShareWithEveryone from "../../../components/consumer/ShareWithEveryone.jsx";

export default function QuickCompose({
  placeholder,
  onSubmit,
  busy = false,
  acceptPhoto = false,
  acceptVideo = false,
  inputType = "text",
  defaultValue = "",
  submitLabel = "Post",
  testId = "quick-compose",
  autoFocus = false,
  /** Show the meal sharing choice and hand it to onSubmit as `shareEveryone`. */
  askSharing = false,
}) {
  const [text, setText] = useState(defaultValue);
  const [file, setFile] = useState(null);
  const acceptMedia = acceptPhoto || acceptVideo;
  const [shareChoice, setShareChoice] = useState(null);
  const shareEveryone = shareChoice ?? isVideoFile(file);

  async function handleSubmit(e) {
    e.preventDefault();
    const value = String(text || "").trim();
    if (!value && !file) return;
    await onSubmit({ text: value, file, mediaKind: isVideoFile(file) ? "video" : file ? "photo" : null, ...(askSharing ? { shareEveryone } : {}) });
    setShareChoice(null);
    setText(inputType === "date" ? defaultValue || value : "");
    setFile(null);
  }

  return (
    <form onSubmit={handleSubmit} data-testid={testId} style={styles.form}>
      {acceptMedia ? (
        <MenuplyMediaPicker
          file={file}
          onFile={setFile}
          onClear={() => setFile(null)}
          disabled={busy}
          facingMode="environment"
          allowPhoto={acceptPhoto}
          allowVideo={acceptVideo}
          testId="quick-compose-media"
          ariaLabel="Add photo or video"
        />
      ) : null}
      <input
        type={inputType}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        disabled={busy}
        maxLength={inputType === "text" ? 160 : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        style={styles.input}
      />
      <button
        type="submit"
        disabled={busy || (!String(text).trim() && !file)}
        style={socialBtn.primary}
      >
        {busy ? "…" : submitLabel}
      </button>
      {askSharing && (String(text).trim() || file) ? (
        <ShareWithEveryone checked={shareEveryone} onChange={setShareChoice} disabled={busy} />
      ) : null}
    </form>
  );
}

const styles = {
  form: {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
    margin: "8px 0 0",
    flexWrap: "wrap",
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    padding: "10px 12px",
    borderRadius: 10,
    border: "1.5px solid #d1d5db",
    fontSize: 15,
    fontFamily: "inherit",
    color: "#0f172a",
    background: "#fff",
    boxSizing: "border-box",
  },
};
