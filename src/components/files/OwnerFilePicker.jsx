import React, { useEffect, useRef, useState } from "react";
import { addFiles, fileKey, moveFile, splitAccept } from "../../lib/ownerFileSelection.js";

/**
 * The one file picker for every menu upload and every Owner Backend file input.
 * File Picker Contract: docs/guardrails/2026-12-08_owner-backend-file-picker-contract.md
 *
 * Multiple selection is the default. Pass `single` only when the operation takes exactly one file.
 * `files` + `onChange(nextFiles)` hold the selection; each pick appends.
 */

const noteStyle = { fontSize: 12, color: "#6b7280", marginTop: 6 };
const linkStyle = { border: "none", background: "transparent", padding: 0, marginLeft: 8, color: "#b42318", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };

const sizeText = (bytes) => (bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

const moveStyle = { border: "1px solid #d0d5dd", borderRadius: 6, background: "#fff", color: "#111", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", padding: "4px 9px" };

function FileThumb({ file }) {
  const imageRef = useRef(null);
  const isImage = Boolean(file.type?.startsWith("image/")) && typeof URL.createObjectURL === "function";
  useEffect(() => {
    if (!isImage || !imageRef.current) return undefined;
    const url = URL.createObjectURL(file);
    imageRef.current.src = url;
    return () => URL.revokeObjectURL?.(url);
  }, [file, isImage]);
  const box = { width: 48, height: 48, borderRadius: 8, flexShrink: 0, border: "1px solid #e2e8f0" };
  if (isImage) return <img ref={imageRef} alt="" style={{ ...box, objectFit: "cover" }} />;
  return (
    <span aria-hidden style={{ ...box, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, color: "#64748b" }}>
      {(file.name.split(".").pop() || "").slice(0, 4).toUpperCase()}
    </span>
  );
}

/** Previews in page order, with Remove and (when `onMove` is given) earlier/later. */
export function SelectedFileList({ files, onRemove, onMove, disabled }) {
  if (!files.length) return null;
  return (
    <div style={{ marginTop: 8 }} data-testid="owner-file-list">
      <div style={noteStyle}>
        {files.length} file{files.length === 1 ? "" : "s"} selected
        {onMove && files.length > 1 ? " · in page order" : ""}
      </div>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {files.map((f, i) => (
          <li key={fileKey(f)} data-testid="selected-file" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, marginTop: 6 }}>
            <FileThumb file={f} />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere", textAlign: "left" }}>
              <strong>{i + 1}.</strong> {f.name} <span style={{ color: "#6b7280" }}>· {sizeText(f.size)}</span>
            </span>
            {onMove && files.length > 1 ? (
              <>
                <button type="button" aria-label={`Move ${f.name} earlier`} disabled={disabled || i === 0} style={moveStyle} onClick={() => onMove(i, i - 1)}>↑</button>
                <button type="button" aria-label={`Move ${f.name} later`} disabled={disabled || i === files.length - 1} style={moveStyle} onClick={() => onMove(i, i + 1)}>↓</button>
              </>
            ) : null}
            <button type="button" aria-label={`Remove ${f.name}`} disabled={disabled} style={linkStyle} onClick={() => onRemove(i)}>
              Remove
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Menu page photos: "Choose photos" opens the library for many at once (never `capture`, which
 * forces the camera), "Take a photo" adds one camera shot. Both append to the same list.
 */
export function MenuPagePicker({ files, onChange, disabled = false, maxFileBytes, onNotice }) {
  const libraryRef = useRef(null);
  const cameraRef = useRef(null);
  const [notice, setNotice] = useState("");

  const pick = (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = "";
    if (!picked.length) return;
    const notImages = picked.filter((f) => !f.type?.startsWith("image/"));
    const tooBig = picked.filter((f) => f.type?.startsWith("image/") && maxFileBytes && f.size > maxFileBytes);
    const result = addFiles(files, picked.filter((f) => !notImages.includes(f) && !tooBig.includes(f)));
    const notes = [];
    if (notImages.length) notes.push(`Not added (not a photo): ${notImages.map((f) => f.name).join(", ")}.`);
    if (tooBig.length) notes.push(`Not added (over ${Math.round(maxFileBytes / 1048576)} MB): ${tooBig.map((f) => f.name).join(", ")}.`);
    if (result.duplicates.length) notes.push(`Already selected: ${result.duplicates.join(", ")}.`);
    setNotice(notes.join(" "));
    onNotice?.(notes.join(" "));
    onChange(result.files);
  };

  const button = { ...moveStyle, fontSize: 14, padding: "12px 14px", flex: 1, minHeight: 46 };

  return (
    <div data-testid="menu-page-picker">
      <input ref={libraryRef} type="file" accept="image/*" multiple hidden aria-label="Choose menu photos" onChange={pick} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden aria-label="Take a menu photo" onChange={pick} />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" disabled={disabled} style={button} onClick={() => libraryRef.current?.click()}>
          {files.length ? "Add more photos" : "Choose photos"}
        </button>
        <button type="button" disabled={disabled} style={button} onClick={() => cameraRef.current?.click()}>
          Take a photo
        </button>
      </div>
      {notice ? <div role="status" style={{ ...noteStyle, color: "#9a6700" }}>{notice}</div> : null}
      <SelectedFileList
        files={files}
        disabled={disabled}
        onRemove={(i) => { setNotice(""); onChange(files.filter((_, j) => j !== i)); }}
        onMove={(from, to) => onChange(moveFile(files, from, to))}
      />
    </div>
  );
}

export default function OwnerFilePicker({ files, onChange, accept, single = false, maxFiles, disabled = false, showList = true, label = "Files" }) {
  const [notice, setNotice] = useState("");
  const { photos, documents } = splitAccept(accept);
  const inputs = photos && documents
    ? [{ kind: "photos", title: "Photos", accept: photos }, { kind: "documents", title: "PDFs and documents", accept: documents }]
    : [{ kind: photos ? "photos" : "documents", title: "", accept }];

  const pick = (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = ""; // lets the next pick open fresh, including the same file again
    if (!picked.length) return;
    if (single) {
      setNotice("");
      onChange([picked[0]]);
      return;
    }
    const result = addFiles(files, picked, { maxFiles });
    const notes = [];
    if (result.duplicates.length) notes.push(`Already selected: ${result.duplicates.join(", ")}.`);
    if (result.overLimit.length) notes.push(`Not added (limit ${maxFiles} files): ${result.overLimit.join(", ")}.`);
    setNotice(notes.join(" "));
    onChange(result.files);
  };

  return (
    <div>
      {inputs.map((input) => (
        <div key={input.kind} style={{ marginBottom: inputs.length > 1 ? 6 : 0 }}>
          {input.title ? <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2 }}>{input.title}</div> : null}
          <input
            type="file"
            multiple={!single}
            accept={input.accept}
            disabled={disabled}
            aria-label={input.title ? `${label}: ${input.title}` : label}
            onChange={pick}
          />
        </div>
      ))}
      {notice ? <div role="status" style={{ ...noteStyle, color: "#9a6700" }}>{notice}</div> : null}
      {showList ? (
        <SelectedFileList
          files={files}
          disabled={disabled}
          onRemove={(i) => { setNotice(""); onChange(files.filter((_, j) => j !== i)); }}
          onMove={single ? undefined : (from, to) => onChange(moveFile(files, from, to))}
        />
      ) : null}
    </div>
  );
}
